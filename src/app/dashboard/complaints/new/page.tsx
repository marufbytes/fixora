import type { Metadata } from "next";
import { redirect } from "next/navigation";
import NewComplaintForm, {
  type ComplaintBuildingOption,
  type ComplaintCategoryOption,
} from "@/components/dashboard/NewComplaintForm";
import { COMPLAINT_SUBMITTERS, getTenantOwnerId, requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "New Complaint" };

export default async function NewComplaintPage() {
  const user = await requireRole();
  if (!COMPLAINT_SUBMITTERS.includes(user.role)) {
    redirect("/dashboard/complaints");
  }

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    redirect("/dashboard");
  }

  const [dbUser, buildingRows, categoryRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        unitId: true,
        unit: { select: { id: true, buildingId: true, building: { select: { ownerId: true } } } },
      },
    }),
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
    prisma.category.findMany({
      where: {
        OR: [{ organizationId: null }, { organization: { ownerId: tenantOwnerId } }],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const buildings: ComplaintBuildingOption[] = buildingRows;
  const categories: ComplaintCategoryOption[] = categoryRows;
  const validLinkedUnit =
    dbUser?.unit?.building.ownerId === tenantOwnerId ? dbUser.unit : null;
  const defaultBuildingId = validLinkedUnit?.buildingId ?? buildings[0]?.id ?? "";
  const defaultUnitId =
    validLinkedUnit?.id ??
    buildings.find((b) => b.id === defaultBuildingId)?.units[0]?.id ??
    "";

  return (
    <NewComplaintForm
      buildings={buildings}
      categories={categories}
      defaultBuildingId={defaultBuildingId}
      defaultUnitId={defaultUnitId}
    />
  );
}
