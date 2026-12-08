import { NextResponse } from "next/server";
import { getSessionUser, getTenantOwnerId, isRole, STAFF_ROLES } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ error: "Forbidden: You are not assigned to an Owner workspace" }, { status: 403 });
  }

  const { id } = await params;
  if (id === user.id) {
    return NextResponse.json(
      { error: "Forbidden: Use Account Settings to update your own profile" },
      { status: 403 },
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      ownerId: true,
      unitId: true,
      technicianOwners: { select: { ownerId: true } },
    },
  });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const isTechInTeam =
    target.role === "TECHNICIAN" &&
    (target.ownerId === tenantOwnerId ||
      target.technicianOwners.some((t) => t.ownerId === tenantOwnerId));

  // Strict multi-tenant isolation: never edit OWNER accounts or users belonging to another Owner / unassigned
  if (target.role === "OWNER" || (target.ownerId !== tenantOwnerId && !isTechInTeam)) {
    return NextResponse.json(
      { error: "Forbidden: You can only modify team members and residents in your workspace" },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const data: {
      name?: string;
      phone?: string | null;
      role?: "RESIDENT" | "MANAGER" | "TECHNICIAN";
      ownerId?: string | null;
      organizationId?: string | null;
      unitId?: string | null;
    } = {};

    if (body?.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
      data.name = name;
    }
    if (body?.phone !== undefined) {
      data.phone = typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
    }

    let nextRole = target.role as "RESIDENT" | "MANAGER" | "TECHNICIAN";
    if (body?.role !== undefined) {
      if (!isRole(body.role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      if (body.role === "OWNER") {
        return NextResponse.json({ error: "Cannot assign the Owner role" }, { status: 403 });
      }
      if (target.role === "TECHNICIAN" && body.role !== "TECHNICIAN") {
        const hasOtherOwners =
          target.technicianOwners.some((t) => t.ownerId !== tenantOwnerId) ||
          (target.ownerId !== null && target.ownerId !== tenantOwnerId);
        if (hasOtherOwners) {
          return NextResponse.json(
            {
              error:
                "Cannot change role to Resident or Manager while this technician also works with another Owner.",
            },
            { status: 409 },
          );
        }
        data.ownerId = tenantOwnerId;
      } else if (target.role !== "TECHNICIAN" && body.role === "TECHNICIAN") {
        data.ownerId = null;
        data.unitId = null;
      }
      nextRole = body.role;
      data.role = body.role;
    }

    if (body?.organizationId !== undefined) {
      const organizationId =
        typeof body.organizationId === "string" && body.organizationId.trim() ? body.organizationId.trim() : null;
      if (organizationId) {
        const org = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { id: true, ownerId: true },
        });
        if (!org || org.ownerId !== tenantOwnerId) {
          return NextResponse.json({ error: "Forbidden: Organization does not belong to your workspace" }, { status: 403 });
        }
      }
      data.organizationId = organizationId;
    }

    if (nextRole !== "RESIDENT") {
      if (body?.unitId !== undefined || target.unitId !== null) {
        data.unitId = null;
      }
    } else if (body?.unitId !== undefined) {
      const unitId = typeof body.unitId === "string" && body.unitId.trim() ? body.unitId.trim() : null;
      if (unitId) {
        const unit = await prisma.unit.findUnique({
          where: { id: unitId },
          select: { id: true, building: { select: { ownerId: true } } },
        });
        if (!unit || unit.building.ownerId !== tenantOwnerId) {
          return NextResponse.json({ error: "Forbidden: Unit does not belong to your workspace" }, { status: 403 });
        }
      }
      data.unitId = unitId;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (target.role !== "TECHNICIAN" && nextRole === "TECHNICIAN") {
        await tx.technicianOwner.upsert({
          where: {
            technicianId_ownerId: {
              technicianId: id,
              ownerId: tenantOwnerId,
            },
          },
          create: { technicianId: id, ownerId: tenantOwnerId },
          update: {},
        });
      } else if (target.role === "TECHNICIAN" && nextRole !== "TECHNICIAN") {
        await tx.technicianOwner.deleteMany({
          where: { technicianId: id, ownerId: tenantOwnerId },
        });
      }

      return tx.user.update({
        where: { id },
        data,
        select: { id: true, name: true, email: true, role: true, phone: true, organizationId: true, unitId: true },
      });
    });

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ error: "Forbidden: You are not assigned to an Owner workspace" }, { status: 403 });
  }

  const { id } = await params;
  if (id === user.id) {
    return NextResponse.json({ error: "Forbidden: You cannot delete your own account" }, { status: 403 });
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      ownerId: true,
      technicianOwners: {
        where: { ownerId: tenantOwnerId },
        select: { id: true },
      },
    },
  });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (target.role === "OWNER") {
    return NextResponse.json(
      { error: "Forbidden: Owner accounts cannot be deleted from team management" },
      { status: 403 },
    );
  }

  // Multi-Owner TECHNICIAN: ONLY unlink from this Owner's team; NEVER delete the User account
  if (target.role === "TECHNICIAN") {
    const inThisTeam = target.technicianOwners.length > 0 || target.ownerId === tenantOwnerId;
    if (!inThisTeam) {
      return NextResponse.json(
        { error: "Forbidden: This technician is not in your team" },
        { status: 403 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.technicianOwner.deleteMany({
        where: { technicianId: id, ownerId: tenantOwnerId },
      });
      if (target.ownerId === tenantOwnerId) {
        await tx.user.update({
          where: { id },
          data: { ownerId: null },
        });
      }
    });

    return NextResponse.json({ message: "Technician removed from your team", unlinked: true });
  }

  if (target.ownerId !== tenantOwnerId) {
    return NextResponse.json(
      { error: "Forbidden: You can only delete team members and residents in your workspace" },
      { status: 403 },
    );
  }

  if (user.role === "MANAGER" && target.role !== "RESIDENT") {
    return NextResponse.json({ error: "Managers can only remove residents and technicians" }, { status: 403 });
  }

  try {
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ message: "User deleted" });
  } catch {
    return NextResponse.json(
      { error: "Cannot delete this user because they have linked complaints or buildings" },
      { status: 400 },
    );
  }
}
