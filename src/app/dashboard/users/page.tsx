import type { Metadata } from "next";
import { redirect } from "next/navigation";
import UserManager, { type BuildingUnitOption } from "@/components/dashboard/UserManager";
import { STAFF_ROLES, getTenantOwnerId, requireRole } from "@/lib/rbac";
import {
  listOrganizationOptions,
  listOtherUsersReadOnly,
  listPendingJoinRequests,
  listTenantUsers,
} from "@/lib/user-queries";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await requireRole(STAFF_ROLES);
  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    redirect("/dashboard");
  }

  const [users, otherUsers, joinRequests, organizations, buildingRows] = await Promise.all([
    listTenantUsers(user),
    user.role === "OWNER" ? listOtherUsersReadOnly(user.id) : Promise.resolve([]),
    user.role === "OWNER" ? listPendingJoinRequests(user.id) : Promise.resolve([]),
    listOrganizationOptions(user),
    prisma.building.findMany({
      where: { ownerId: tenantOwnerId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        units: {
          orderBy: [{ floor: "asc" }, { unitNumber: "asc" }],
          select: { id: true, unitNumber: true, floor: true },
        },
      },
    }),
  ]);

  const buildings: BuildingUnitOption[] = buildingRows;

  return (
    <UserManager
      users={users}
      otherUsers={otherUsers}
      joinRequests={joinRequests}
      buildings={buildings}
      organizations={organizations}
      currentUserId={user.id}
      currentRole={user.role}
    />
  );
}
