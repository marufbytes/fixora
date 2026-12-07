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
    select: { id: true, role: true, ownerId: true },
  });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Strict multi-tenant isolation: never edit OWNER accounts or users belonging to another Owner / unassigned
  if (target.role === "OWNER" || target.ownerId !== tenantOwnerId) {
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
    if (body?.role !== undefined) {
      if (!isRole(body.role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      if (body.role === "OWNER") {
        return NextResponse.json({ error: "Cannot assign the Owner role" }, { status: 403 });
      }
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
    if (body?.unitId !== undefined) {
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

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, phone: true, organizationId: true, unitId: true },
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
    select: { id: true, role: true, ownerId: true },
  });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (target.role === "OWNER" || target.ownerId !== tenantOwnerId) {
    return NextResponse.json(
      { error: "Forbidden: You can only delete team members and residents in your workspace" },
      { status: 403 },
    );
  }

  if (user.role === "MANAGER" && target.role !== "RESIDENT" && target.role !== "TECHNICIAN") {
    return NextResponse.json({ error: "Managers can only delete residents and technicians" }, { status: 403 });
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
