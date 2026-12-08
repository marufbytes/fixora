import type { Metadata } from "next";
import { redirect } from "next/navigation";
import FindOwnerPanel, {
  type DirectoryOwnerItem,
  type MyJoinRequestItem,
} from "@/components/dashboard/FindOwnerPanel";
import { getTechnicianOwnerIds, requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Join an Owner" };

export default async function JoinOwnerPage() {
  const user = await requireRole();

  if (user.role === "OWNER") {
    redirect("/dashboard/users");
  }

  // Single-owner roles (RESIDENT / MANAGER) who already belong to an Owner cannot join a second Owner
  if (user.role !== "TECHNICIAN" && user.ownerId) {
    redirect("/dashboard");
  }

  const [ownerRows, requestRows, techLinks] = await Promise.all([
    prisma.user.findMany({
      where: { role: "OWNER" },
      orderBy: { name: "asc" },
      take: 50,
      select: {
        id: true,
        name: true,
        email: true,
        ownedOrganizations: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, address: true },
        },
        buildings: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, address: true },
        },
      },
    }),
    prisma.joinRequest.findMany({
      where: { requesterId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        ownerId: true,
        requestedRole: true,
        message: true,
        status: true,
        createdAt: true,
        owner: {
          select: {
            name: true,
            email: true,
            ownedOrganizations: { take: 1, select: { name: true } },
          },
        },
        building: { select: { name: true } },
      },
    }),
    user.role === "TECHNICIAN"
      ? prisma.technicianOwner.findMany({
          where: { technicianId: user.id },
          select: { ownerId: true },
        })
      : Promise.resolve([]),
  ]);

  const linkedOwnerIds =
    user.role === "TECHNICIAN"
      ? Array.from(
          new Set([
            ...getTechnicianOwnerIds(user),
            ...techLinks.map((t) => t.ownerId),
          ]),
        )
      : [];

  const owners: DirectoryOwnerItem[] = ownerRows.map((o) => ({
    id: o.id,
    name: o.name,
    email: o.email,
    organizations: o.ownedOrganizations,
    buildings: o.buildings,
  }));

  const myRequests: MyJoinRequestItem[] = requestRows.map((r) => ({
    id: r.id,
    ownerId: r.ownerId,
    ownerName: r.owner.name,
    ownerEmail: r.owner.email,
    organizationName: r.owner.ownedOrganizations[0]?.name ?? null,
    buildingName: r.building?.name ?? null,
    requestedRole: r.requestedRole,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <FindOwnerPanel
      viewerName={user.name}
      viewerRole={user.role}
      owners={owners}
      myRequests={myRequests}
      linkedOwnerIds={linkedOwnerIds}
    />
  );
}
