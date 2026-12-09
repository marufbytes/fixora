import { NextResponse } from "next/server";
import { getSessionUser, getTechnicianOwnerIds } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import type { ComplaintPriority } from "@/components/ui/Badges";

const VALID_PRIORITIES: readonly ComplaintPriority[] = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"];

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "TECHNICIAN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const priorityParam = (searchParams.get("priority") ?? "").trim().toUpperCase();

  const [rows, pendingRequests] = await Promise.all([
    prisma.complaint.findMany({
      where: {
        status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] },
        ...(VALID_PRIORITIES.includes(priorityParam as ComplaintPriority)
          ? { priority: priorityParam as ComplaintPriority }
          : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { category: { name: { contains: q, mode: "insensitive" } } },
                { unit: { building: { name: { contains: q, mode: "insensitive" } } } },
                { unit: { building: { address: { contains: q, mode: "insensitive" } } } },
                { unit: { building: { owner: { name: { contains: q, mode: "insensitive" } } } } },
              ],
            }
          : {}),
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

  // Strictly non-sensitive fields only (no resident phone, email, or unit number)
  const issues = rows.map((r) => ({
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

  return NextResponse.json({ issues });
}
