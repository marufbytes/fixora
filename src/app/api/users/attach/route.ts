import { NextResponse } from "next/server";
import { STAFF_ROLES, getSessionUser, getTenantOwnerId } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json(
      { error: "Forbidden: You are not assigned to an Owner workspace" },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const organizationId =
      typeof body?.organizationId === "string" && body.organizationId.trim()
        ? body.organizationId.trim()
        : null;
    const unitId =
      typeof body?.unitId === "string" && body.unitId.trim() ? body.unitId.trim() : null;

    if (!userId) {
      return NextResponse.json({ error: "Please select a user to add" }, { status: 400 });
    }

    const [target, ownerRecord] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          ownerId: true,
          unitId: true,
          unit: { select: { id: true, building: { select: { ownerId: true } } } },
          technicianOwners: {
            where: { ownerId: tenantOwnerId },
            select: { id: true },
          },
        },
      }),
      prisma.user.findUnique({
        where: { id: tenantOwnerId },
        select: {
          name: true,
          ownedOrganizations: {
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { id: true },
          },
        },
      }),
    ]);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role === "OWNER") {
      return NextResponse.json(
        { error: "Owner accounts cannot be attached to another Owner's workspace" },
        { status: 403 },
      );
    }

    // Validate organizationId if supplied
    let resolvedOrganizationId = organizationId;
    if (resolvedOrganizationId) {
      const org = await prisma.organization.findUnique({
        where: { id: resolvedOrganizationId },
        select: { id: true, ownerId: true },
      });
      if (!org || org.ownerId !== tenantOwnerId) {
        return NextResponse.json(
          { error: "Forbidden: Organization does not belong to your workspace" },
          { status: 403 },
        );
      }
    } else {
      resolvedOrganizationId = ownerRecord?.ownedOrganizations[0]?.id ?? null;
    }

    // Validate unitId if supplied
    if (unitId) {
      const unit = await prisma.unit.findUnique({
        where: { id: unitId },
        select: { id: true, building: { select: { ownerId: true } } },
      });
      if (!unit || unit.building.ownerId !== tenantOwnerId) {
        return NextResponse.json(
          { error: "Forbidden: Unit does not belong to your workspace" },
          { status: 403 },
        );
      }
    }

    const ownerName = ownerRecord?.name ?? "your property Owner";

    // Multi-Owner Rule for TECHNICIAN
    if (target.role === "TECHNICIAN") {
      if (target.technicianOwners.length > 0 || target.ownerId === tenantOwnerId) {
        return NextResponse.json(
          { error: "This technician is already in your team." },
          { status: 409 },
        );
      }

      await prisma.$transaction([
        prisma.technicianOwner.create({
          data: {
            technicianId: target.id,
            ownerId: tenantOwnerId,
          },
        }),
        prisma.joinRequest.updateMany({
          where: {
            requesterId: target.id,
            ownerId: tenantOwnerId,
            status: "PENDING",
          },
          data: { status: "ACCEPTED" },
        }),
        prisma.notification.create({
          data: {
            userId: target.id,
            title: "Added to Maintenance Team",
            message: `You have been added to ${ownerName}'s maintenance team as a technician.`,
            link: "/dashboard",
          },
        }),
      ]);

      return NextResponse.json({
        user: {
          id: target.id,
          name: target.name,
          email: target.email,
          role: target.role,
        },
      });
    }

    // Strict 1-Owner Rule for RESIDENT and MANAGER
    if (target.ownerId === tenantOwnerId) {
      return NextResponse.json(
        { error: "This user is already in your team." },
        { status: 409 },
      );
    }
    if (target.ownerId !== null) {
      return NextResponse.json(
        { error: "This user is already assigned to another owner." },
        { status: 409 },
      );
    }

    const resolvedUnitId =
      target.role === "RESIDENT"
        ? unitId ??
          (target.unit && target.unit.building.ownerId === tenantOwnerId ? target.unit.id : null)
        : null;

    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id: target.id },
        data: {
          ownerId: tenantOwnerId,
          organizationId: resolvedOrganizationId,
          unitId: resolvedUnitId,
        },
        select: { id: true, name: true, email: true, role: true, ownerId: true, unitId: true },
      }),
      prisma.joinRequest.updateMany({
        where: {
          requesterId: target.id,
          ownerId: tenantOwnerId,
          status: "PENDING",
        },
        data: { status: "ACCEPTED" },
      }),
      prisma.joinRequest.updateMany({
        where: {
          requesterId: target.id,
          ownerId: { not: tenantOwnerId },
          status: "PENDING",
        },
        data: { status: "REJECTED" },
      }),
      prisma.notification.create({
        data: {
          userId: target.id,
          title: "Added to Workspace",
          message: `You have been added to ${ownerName}'s workspace as a ${target.role.toLowerCase()}.`,
          link: "/dashboard",
        },
      }),
    ]);

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to add existing user" }, { status: 500 });
  }
}
