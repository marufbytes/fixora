import type { Metadata } from "next";
import TechnicianIssueBoard, {
  type ExploreIssueItem,
} from "@/components/dashboard/TechnicianIssueBoard";
import { getTechnicianOwnerIds, requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Browse Issues" };

export default async function ExploreIssuesPage() {
  const user = await requireRole(["TECHNICIAN"]);

  const [rows, pendingRequests] = await Promise.all([
    prisma.complaint.findMany({
      where: {
        status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        priority: true,
        status: true,
        createdAt: true,
        category: { select: { name: true } },
        aiAnalysis: { select: { suggestedCategory: true } },
        unit: {
          select: {
            building: {
              select: {
                id: true,
                name: true,
                address: true,
                owner: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.joinRequest.findMany({
      where: { requesterId: user.id, status: "PENDING" },
      select: { ownerId: true },
    }),
  ]);

  const linkedOwnerSet = new Set(getTechnicianOwnerIds(user));
  const pendingOwnerSet = new Set(pendingRequests.map((r) => r.ownerId));

  const issues: ExploreIssueItem[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    categoryName: r.category?.name ?? r.aiAnalysis?.suggestedCategory ?? "General",
    priority: r.priority,
    status: r.status,
    buildingId: r.unit.building.id,
    buildingName: r.unit.building.name,
    buildingArea: r.unit.building.address,
    ownerId: r.unit.building.owner.id,
    ownerName: r.unit.building.owner.name,
    createdAt: r.createdAt.toISOString(),
    isLinkedOwner: linkedOwnerSet.has(r.unit.building.owner.id),
    hasPendingRequest: pendingOwnerSet.has(r.unit.building.owner.id),
  }));

  return <TechnicianIssueBoard issues={issues} />;
}
