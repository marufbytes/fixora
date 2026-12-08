import { NextResponse } from "next/server";
import { getSessionUser, ROLE_LABELS } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role === "OWNER") {
    const requests = await prisma.joinRequest.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        requesterId: true,
        ownerId: true,
        requestedRole: true,
        buildingId: true,
        message: true,
        status: true,
        createdAt: true,
        requester: {
          select: { id: true, name: true, email: true, phone: true, role: true, ownerId: true },
        },
        building: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json({ requests });
  }

  const requests = await prisma.joinRequest.findMany({
    where: { requesterId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      ownerId: true,
      requestedRole: true,
      buildingId: true,
      message: true,
      status: true,
      createdAt: true,
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
          ownedOrganizations: { select: { id: true, name: true } },
        },
      },
      building: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role === "OWNER") {
    return NextResponse.json(
      { error: "Owners manage their own workspace and cannot send join requests" },
      { status: 403 },
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      role: true,
      ownerId: true,
      technicianOwners: { select: { ownerId: true } },
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Single-owner roles (RESIDENT / MANAGER) can belong to at most one Owner at a time
  if (dbUser.role !== "TECHNICIAN" && dbUser.ownerId) {
    return NextResponse.json(
      { error: "You already belong to an Owner's workspace" },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const ownerId = typeof body?.ownerId === "string" ? body.ownerId.trim() : "";
    const buildingId =
      typeof body?.buildingId === "string" && body.buildingId.trim()
        ? body.buildingId.trim()
        : null;
    const message =
      typeof body?.message === "string" && body.message.trim()
        ? body.message.trim().slice(0, 400)
        : null;

    if (!ownerId) {
      return NextResponse.json({ error: "Please select an Owner to join" }, { status: 400 });
    }

    const targetOwner = await prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, name: true, role: true },
    });

    if (!targetOwner || targetOwner.role !== "OWNER") {
      return NextResponse.json({ error: "Selected Owner was not found" }, { status: 404 });
    }

    // Technicians can join multiple Owners, but cannot re-join an Owner they are already linked with
    if (
      dbUser.role === "TECHNICIAN" &&
      (dbUser.ownerId === targetOwner.id ||
        dbUser.technicianOwners.some((t) => t.ownerId === targetOwner.id))
    ) {
      return NextResponse.json(
        { error: "You are already a member of this Owner's team" },
        { status: 400 },
      );
    }

    if (buildingId) {
      const building = await prisma.building.findUnique({
        where: { id: buildingId },
        select: { id: true, ownerId: true },
      });
      if (!building || building.ownerId !== targetOwner.id) {
        return NextResponse.json(
          { error: "Selected building does not belong to that Owner" },
          { status: 400 },
        );
      }
    }

    const existingPending = await prisma.joinRequest.findFirst({
      where: {
        requesterId: dbUser.id,
        ownerId: targetOwner.id,
        status: "PENDING",
      },
      select: { id: true },
    });

    if (existingPending) {
      return NextResponse.json(
        { error: "You already have a pending join request with this Owner" },
        { status: 400 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const jr = await tx.joinRequest.create({
        data: {
          requesterId: dbUser.id,
          ownerId: targetOwner.id,
          requestedRole: dbUser.role,
          buildingId,
          message,
          status: "PENDING",
        },
        select: {
          id: true,
          ownerId: true,
          requestedRole: true,
          buildingId: true,
          message: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: targetOwner.id,
          title: `New Join Request · ${ROLE_LABELS[dbUser.role]}`,
          message: `${dbUser.name} requested to join your workspace as a ${ROLE_LABELS[dbUser.role]}.`,
          link: "/dashboard/users",
        },
      });

      return jr;
    });

    return NextResponse.json({ joinRequest: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit join request" }, { status: 500 });
  }
}
