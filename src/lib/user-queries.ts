import { prisma } from "@/lib/prisma";
import { getTenantOwnerId, type Role, type SessionUser } from "@/lib/rbac";

export interface UserListItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  ownerId: string | null;
  organizationId: string | null;
  organizationName: string | null;
  unitId: string | null;
  unitNumber: string | null;
  buildingId: string | null;
  buildingName: string | null;
  submittedCount: number;
  assignedCount: number;
  activeAssignedCount: number;
  createdAt: string;
}

export interface OtherUserReadOnlyItem {
  id: string;
  name: string;
  role: Role;
  organizationOrStatus: string;
  createdAt: string;
}

export interface PendingJoinRequestItem {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string | null;
  requestedRole: Role;
  buildingId: string | null;
  buildingName: string | null;
  message: string | null;
  status: string;
  createdAt: string;
}

/** Selection for my tenant users — never includes the password hash. */
const userListSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  ownerId: true,
  organizationId: true,
  organization: { select: { name: true } },
  unitId: true,
  unit: { select: { id: true, unitNumber: true, floor: true, building: { select: { id: true, name: true } } } },
  createdAt: true,
  _count: { select: { submittedComplaints: true, assignedComplaints: true } },
} as const;

/**
 * Lists users strictly inside the active tenant (`user.ownerId === tenantOwnerId`, plus the tenant Owner row).
 */
export async function listTenantUsers(viewer: SessionUser, roleFilter?: Role): Promise<UserListItem[]> {
  const tenantOwnerId = getTenantOwnerId(viewer);
  if (!tenantOwnerId) return [];

  const where: Record<string, unknown> = {
    OR: [{ ownerId: tenantOwnerId }, { id: tenantOwnerId }],
    ...(roleFilter ? { role: roleFilter } : {}),
  };

  const rows = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 500,
    select: userListSelect,
  });

  const technicianIds = rows.filter((r) => r.role === "TECHNICIAN").map((r) => r.id);
  const activeGroups = technicianIds.length
    ? await prisma.complaint.groupBy({
        by: ["technicianId"],
        where: {
          technicianId: { in: technicianIds },
          status: { notIn: ["COMPLETED", "CONFIRMED"] },
          unit: { building: { ownerId: tenantOwnerId } },
        },
        _count: { _all: true },
      })
    : [];
  const activeByTechnician = new Map<string, number>();
  for (const g of activeGroups) {
    if (g.technicianId) activeByTechnician.set(g.technicianId, g._count._all);
  }

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    ownerId: r.ownerId,
    organizationId: r.organizationId,
    organizationName: r.organization?.name ?? null,
    unitId: r.unitId,
    unitNumber: r.unit?.unitNumber ?? null,
    buildingId: r.unit?.building.id ?? null,
    buildingName: r.unit?.building.name ?? null,
    submittedCount: r._count.submittedComplaints,
    assignedCount: r._count.assignedComplaints,
    activeAssignedCount: activeByTechnician.get(r.id) ?? 0,
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Sanitized read-only directory of users outside the Owner's tenant.
 * Zero private phone, email, or apartment unit data is returned.
 */
export async function listOtherUsersReadOnly(ownerId: string): Promise<OtherUserReadOnlyItem[]> {
  const rows = await prisma.user.findMany({
    where: {
      id: { not: ownerId },
      OR: [{ ownerId: null }, { ownerId: { not: ownerId } }],
    },
    orderBy: { createdAt: "desc" },
    take: 300,
    select: {
      id: true,
      name: true,
      role: true,
      ownerId: true,
      createdAt: true,
      organization: { select: { name: true } },
      ownedOrganizations: { take: 1, select: { name: true } },
      owner: { select: { name: true } },
    },
  });

  return rows.map((r) => {
    let organizationOrStatus = "Unassigned";
    if (r.role === "OWNER") {
      organizationOrStatus = r.ownedOrganizations[0]?.name ?? "Independent Owner";
    } else if (r.organization?.name) {
      organizationOrStatus = r.organization.name;
    } else if (r.owner?.name) {
      organizationOrStatus = `${r.owner.name}'s Workspace`;
    }
    return {
      id: r.id,
      name: r.name,
      role: r.role,
      organizationOrStatus,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

/** Lists pending join requests addressed to a specific OWNER. */
export async function listPendingJoinRequests(ownerId: string): Promise<PendingJoinRequestItem[]> {
  const rows = await prisma.joinRequest.findMany({
    where: { ownerId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      requesterId: true,
      requestedRole: true,
      buildingId: true,
      message: true,
      status: true,
      createdAt: true,
      requester: { select: { name: true, email: true, phone: true } },
      building: { select: { name: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    requesterId: r.requesterId,
    requesterName: r.requester.name,
    requesterEmail: r.requester.email,
    requesterPhone: r.requester.phone,
    requestedRole: r.requestedRole,
    buildingId: r.buildingId,
    buildingName: r.building?.name ?? null,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Organizations a staff user may attach categories/users/buildings to (strictly tenant-scoped). */
export async function listOrganizationOptions(user: SessionUser) {
  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) return [];
  return prisma.organization.findMany({
    where: { ownerId: tenantOwnerId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
