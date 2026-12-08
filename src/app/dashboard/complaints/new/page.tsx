import type { Metadata } from "next";
import { redirect } from "next/navigation";
import NewComplaintForm, {
  type ComplaintBuildingOption,
  type ComplaintCategoryOption,
} from "@/components/dashboard/NewComplaintForm";
import { listCategoriesForOwners } from "@/lib/categories";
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
    listCategoriesForOwners([tenantOwnerId]),
  ]);

  const validLinkedUnit =
    dbUser?.unit?.building.ownerId === tenantOwnerId ? dbUser.unit : null;

  // If a Resident has an Owner/Manager-assigned flat, scope their form to that single Building & Unit
  let buildings: ComplaintBuildingOption[] = buildingRows;
  if (user.role === "RESIDENT" && validLinkedUnit) {
    const matchedBuilding = buildingRows.find((b) => b.id === validLinkedUnit.buildingId);
    const matchedUnit = matchedBuilding?.units.find((u) => u.id === validLinkedUnit.id);
    if (matchedBuilding && matchedUnit) {
      buildings = [
        {
          id: matchedBuilding.id,
          name: matchedBuilding.name,
          units: [matchedUnit],
        },
      ];
    }
  }

  const categories: ComplaintCategoryOption[] = categoryRows;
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
