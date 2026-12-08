import { NextResponse } from "next/server";
import { getSessionUser, ROLE_LABELS } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role === "OWNER") {
    return NextResponse.json(
      { error: "Owners manage their own workspace and cannot leave it" },
      { status: 403 },
    );
  }

  let requestedOwnerId = "";
  try {
    const body = await req.json();
    if (typeof body?.ownerId === "string") {
      requestedOwnerId = body.ownerId.trim();
    }
  } catch {
    // Empty JSON body is fine for single-owner RESIDENT / MANAGER
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      role: true,
      ownerId: true,
      technicianOwners: {
        select: { ownerId: true },
      },
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  try {
    // Multi-owner TECHNICIAN: unlink a specific Owner from TechnicianOwner
    if (dbUser.role === "TECHNICIAN") {
      const linkedOwnerIds = Array.from(
        new Set([
          ...dbUser.technicianOwners.map((t) => t.ownerId),
          ...(dbUser.ownerId ? [dbUser.ownerId] : []),
        ]),
      );

      if (linkedOwnerIds.length === 0) {
        return NextResponse.json(
          { error: "You are not currently linked to any Owner workspace" },
          { status: 400 },
        );
      }

      const ownerIdToLeave =
        requestedOwnerId || (linkedOwnerIds.length === 1 ? linkedOwnerIds[0] : "");

      if (!ownerIdToLeave) {
        return NextResponse.json(
          { error: "Please select which Owner workspace you want to leave" },
          { status: 400 },
        );
      }

      if (!linkedOwnerIds.includes(ownerIdToLeave)) {
        return NextResponse.json(
          { error: "You are not linked to the selected Owner workspace" },
          { status: 400 },
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.technicianOwner.deleteMany({
          where: {
            technicianId: dbUser.id,
            ownerId: ownerIdToLeave,
          },
        });

        if (dbUser.ownerId === ownerIdToLeave) {
          await tx.user.update({
            where: { id: dbUser.id },
            data: { ownerId: null, organizationId: null },
          });
        }

        await tx.notification.create({
          data: {
            userId: ownerIdToLeave,
            title: "Technician Left Team",
            message: `${dbUser.name} left your maintenance team.`,
            link: "/dashboard/users",
          },
        });
      });

      const remainingCount = linkedOwnerIds.length - 1;
      return NextResponse.json({
        message: "You have left the Owner's maintenance team.",
        remainingWorkspaces: remainingCount,
      });
    }

    // Single-owner RESIDENT or MANAGER: clear ownerId, organizationId, and unitId
    if (!dbUser.ownerId) {
      return NextResponse.json(
        { error: "You are not currently linked to any Owner workspace" },
        { status: 400 },
      );
    }

    const previousOwnerId = dbUser.ownerId;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: {
          ownerId: null,
          organizationId: null,
          unitId: null,
        },
      });

      await tx.notification.create({
        data: {
          userId: previousOwnerId,
          title: `${ROLE_LABELS[dbUser.role]} Left Workspace`,
          message: `${dbUser.name} (${ROLE_LABELS[dbUser.role]}) left your workspace.`,
          link: "/dashboard/users",
        },
      });
    });

    return NextResponse.json({
      message: "You have left the workspace.",
      remainingWorkspaces: 0,
    });
  } catch {
    return NextResponse.json({ error: "Failed to leave workspace" }, { status: 500 });
  }
}
