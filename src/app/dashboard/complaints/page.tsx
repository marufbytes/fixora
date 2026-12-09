import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ComplaintList, {
  type BuildingIssueItem,
  type CategoryFilterOption,
  type ComplaintListItem,
} from "@/components/dashboard/ComplaintList";
import { listCategoriesForOwners } from "@/lib/categories";
import {
  COMPLAINT_SUBMITTERS,
  complaintScope,
  getTechnicianOwnerIds,
  getTenantOwnerId,
  hasAssignedWorkspace,
  requireRole,
} from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Complaints" };

export default async function ComplaintsPage() {
  const user = await requireRole();
  if (!hasAssignedWorkspace(user)) {
    redirect("/dashboard");
  }

  const ownerIdsForCategories =
    user.role === "TECHNICIAN"
      ? getTechnicianOwnerIds(user)
      : [getTenantOwnerId(user)!];

  const [rows, categoryRows, residentUnit] = await Promise.all([
    prisma.complaint.findMany({
      where: complaintScope(user),
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        description: true,
        priority: true,
        status: true,
        createdAt: true,
        categoryId: true,
        category: { select: { name: true } },
        unit: { select: { unitNumber: true, building: { select: { name: true } } } },
        technician: { select: { name: true } },
        aiAnalysis: { select: { isDuplicate: true, suggestedCategory: true } },
        _count: { select: { comments: true } },
      },
    }),
    listCategoriesForOwners(ownerIdsForCategories),
    user.role === "RESIDENT"
      ? prisma.user.findUnique({
          where: { id: user.id },
          select: {
            unit: {
              select: {
                buildingId: true,
                building: { select: { name: true, ownerId: true } },
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  const tenantOwnerId = getTenantOwnerId(user);
  const residentBuildingId =
    residentUnit?.unit?.building.ownerId === tenantOwnerId
      ? residentUnit.unit.buildingId
      : null;
  const residentBuildingName =
    residentUnit?.unit?.building.ownerId === tenantOwnerId
      ? residentUnit.unit.building.name
      : null;

  // Non-sensitive building-wide issues for Residents (no other residents' private contact details)
  const buildingIssueRows = residentBuildingId
    ? await prisma.complaint.findMany({
        where: {
          unit: { buildingId: residentBuildingId },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          title: true,
          priority: true,
          status: true,
          createdAt: true,
          residentId: true,
          categoryId: true,
          category: { select: { name: true } },
          aiAnalysis: { select: { suggestedCategory: true } },
        },
      })
    : [];

  const complaints: ComplaintListItem[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    priority: r.priority,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    buildingName: r.unit.building.name,
    unitNumber: r.unit.unitNumber,
    categoryId: r.categoryId,
    categoryName: r.category?.name ?? r.aiAnalysis?.suggestedCategory ?? "General",
    technicianName: r.technician?.name ?? null,
    isDuplicate: r.aiAnalysis?.isDuplicate ?? false,
    commentsCount: r._count.comments,
  }));

  const buildingIssues: BuildingIssueItem[] = buildingIssueRows.map((r) => ({
    id: r.id,
    title: r.title,
    categoryId: r.categoryId,
    categoryName: r.category?.name ?? r.aiAnalysis?.suggestedCategory ?? "General",
    priority: r.priority,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    isMine: r.residentId === user.id,
  }));

  const categories: CategoryFilterOption[] = categoryRows;

  return (
    <ComplaintList
      complaints={complaints}
      buildingIssues={buildingIssues}
      residentBuildingName={residentBuildingName}
      categories={categories}
      role={user.role}
      canCreate={COMPLAINT_SUBMITTERS.includes(user.role)}
    />
  );
}
