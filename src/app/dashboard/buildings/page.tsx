import type { Metadata } from "next";
import { redirect } from "next/navigation";
import BuildingManager, {
  type BuildingItem,
  type BuildingOrganizationOption,
} from "@/components/dashboard/BuildingManager";
import { STAFF_ROLES, getTenantOwnerId, requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Buildings" };

export default async function BuildingsPage() {
  const user = await requireRole(STAFF_ROLES);
  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    redirect("/dashboard");
  }

  const [buildingRows, orgRows] = await Promise.all([
    prisma.building.findMany({
      where: { ownerId: tenantOwnerId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        address: true,
        totalFloors: true,
        organizationId: true,
        organization: { select: { name: true } },
        _count: { select: { units: true } },
        units: {
          select: {
            _count: {
              select: {
                complaints: {
                  where: { status: { notIn: ["COMPLETED", "CONFIRMED"] } },
                },
              },
            },
          },
        },
      },
    }),
    prisma.organization.findMany({
      where: { ownerId: tenantOwnerId },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const buildings: BuildingItem[] = buildingRows.map((b) => ({
    id: b.id,
    name: b.name,
    address: b.address,
    totalFloors: b.totalFloors,
    organizationId: b.organizationId,
    organizationName: b.organization?.name ?? null,
    unitsCount: b._count.units,
    openComplaintsCount: b.units.reduce((sum, u) => sum + u._count.complaints, 0),
  }));

  const organizations: BuildingOrganizationOption[] = orgRows.map((o) => ({
    id: o.id,
    name: o.name,
  }));

  return <BuildingManager buildings={buildings} organizations={organizations} />;
}
