import { NextResponse } from "next/server";
import { STAFF_ROLES, getSessionUser, getTenantOwnerId, type Role } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

const ATTACHABLE_ROLES: readonly Role[] = ["RESIDENT", "MANAGER", "TECHNICIAN"];

export async function GET(req: Request) {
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

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const roleParam = (searchParams.get("role") ?? "ALL").trim().toUpperCase();

  const roleFilter: Role[] =
    roleParam !== "ALL" && ATTACHABLE_ROLES.includes(roleParam as Role)
      ? [roleParam as Role]
      : [...ATTACHABLE_ROLES];

  const rows = await prisma.user.findMany({
    where: {
      role: { in: roleFilter },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 60,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      ownerId: true,
      technicianOwners: {
        where: { ownerId: tenantOwnerId },
        select: { id: true },
      },
      unit: {
        select: {
          id: true,
          unitNumber: true,
          building: { select: { id: true, name: true, ownerId: true } },
        },
      },
    },
  });

  const users = rows.map((u) => {
    let status: "AVAILABLE" | "IN_YOUR_TEAM" | "ASSIGNED_OTHER" = "AVAILABLE";
    let statusLabel = "Available";

    if (u.role === "TECHNICIAN") {
      if (u.technicianOwners.length > 0 || u.ownerId === tenantOwnerId) {
        status = "IN_YOUR_TEAM";
        statusLabel = "Already in your team";
      } else {
        status = "AVAILABLE";
        statusLabel = "Available";
      }
    } else {
      // Strict 1-Owner rule for RESIDENT & MANAGER
      if (u.ownerId === tenantOwnerId) {
        status = "IN_YOUR_TEAM";
        statusLabel = "Already in your team";
      } else if (u.ownerId !== null) {
        status = "ASSIGNED_OTHER";
        statusLabel = "Already assigned to another owner";
      } else {
        status = "AVAILABLE";
        statusLabel = "Available";
      }
    }

    const unitInThisTenant = u.unit && u.unit.building.ownerId === tenantOwnerId;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status,
      statusLabel,
      unitId: unitInThisTenant ? u.unit!.id : null,
      unitNumber: unitInThisTenant ? u.unit!.unitNumber : null,
      buildingId: unitInThisTenant ? u.unit!.building.id : null,
      buildingName: unitInThisTenant ? u.unit!.building.name : null,
    };
  });

  return NextResponse.json({ users });
}
