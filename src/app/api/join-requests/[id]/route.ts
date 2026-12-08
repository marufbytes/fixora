import { NextResponse } from "next/server";
import { getSessionUser, ROLE_LABELS } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden: Only Owners can review join requests" }, { status: 403 });
  }

  const { id } = await params;
  const joinRequest = await prisma.joinRequest.findUnique({
    where: { id },
    select: {
      id: true,
      requesterId: true,
      ownerId: true,
      requestedRole: true,
      buildingId: true,
      status: true,
      requester: {
        select: {
          id: true,
          name: true,
          role: true,
          ownerId: true,
          unit: { select: { id: true, building: { select: { ownerId: true } } } },
        },
      },
    },
  });

  if (!joinRequest) {
    return NextResponse.json({ error: "Join request not found" }, { status: 404 });
  }

  if (joinRequest.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden: This join request belongs to another Owner" }, { status: 403 });
  }

  if (joinRequest.status !== "PENDING") {
    return NextResponse.json({ error: "This join request has already been processed" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const action = typeof body?.action === "string" ? body.action.toUpperCase() : "";

    if (action === "ACCEPT") {
      // Multi-Owner Rule for TECHNICIAN: create TechnicianOwner link without touching other Owners' requests
      if (joinRequest.requester.role === "TECHNICIAN") {
        await prisma.$transaction(async (tx) => {
          await tx.joinRequest.update({
            where: { id },
            data: { status: "ACCEPTED" },
          });

          await tx.technicianOwner.upsert({
            where: {
              technicianId_ownerId: {
                technicianId: joinRequest.requesterId,
                ownerId: user.id,
              },
            },
            create: {
              technicianId: joinRequest.requesterId,
              ownerId: user.id,
            },
            update: {},
          });

          await tx.notification.create({
            data: {
              userId: joinRequest.requesterId,
              title: "Join Request Accepted",
              message: `${user.name} accepted your request to join their maintenance team as a Technician.`,
              link: "/dashboard",
            },
          });
        });

        return NextResponse.json({ message: "Technician added to your team" });
      }

      // Strict 1-Owner Rule for RESIDENT and MANAGER
      if (joinRequest.requester.ownerId && joinRequest.requester.ownerId !== user.id) {
        await prisma.joinRequest.update({
          where: { id },
          data: { status: "REJECTED" },
        });
        return NextResponse.json(
          { error: "This user is already assigned to another owner." },
          { status: 409 },
        );
      }

      const unitId =
        typeof body?.unitId === "string" && body.unitId.trim() ? body.unitId.trim() : null;
      let organizationId =
        typeof body?.organizationId === "string" && body.organizationId.trim()
          ? body.organizationId.trim()
          : null;

      if (unitId) {
        const unit = await prisma.unit.findUnique({
          where: { id: unitId },
          select: { id: true, building: { select: { ownerId: true, organizationId: true } } },
        });
        if (!unit || unit.building.ownerId !== user.id) {
          return NextResponse.json(
            { error: "Selected unit does not belong to your buildings" },
            { status: 400 },
          );
        }
        if (!organizationId && unit.building.organizationId) {
          organizationId = unit.building.organizationId;
        }
      }

      if (organizationId) {
        const org = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { id: true, ownerId: true },
        });
        if (!org || org.ownerId !== user.id) {
          return NextResponse.json(
            { error: "Selected organization does not belong to you" },
            { status: 403 },
          );
        }
      } else {
        const defaultOrg = await prisma.organization.findFirst({
          where: { ownerId: user.id },
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });
        organizationId = defaultOrg?.id ?? null;
      }

      const preservedUnitId =
        joinRequest.requester.unit && joinRequest.requester.unit.building.ownerId === user.id
          ? joinRequest.requester.unit.id
          : null;
      const resolvedUnitId =
        joinRequest.requester.role === "RESIDENT" ? unitId ?? preservedUnitId : null;

      await prisma.$transaction(async (tx) => {
        await tx.joinRequest.update({
          where: { id },
          data: { status: "ACCEPTED" },
        });

        // Cancel any other pending requests from this single-owner user to other owners
        await tx.joinRequest.updateMany({
          where: {
            requesterId: joinRequest.requesterId,
            status: "PENDING",
            id: { not: id },
          },
          data: { status: "REJECTED" },
        });

        await tx.user.update({
          where: { id: joinRequest.requesterId },
          data: {
            ownerId: user.id,
            organizationId,
            unitId: resolvedUnitId,
          },
        });

        await tx.notification.create({
          data: {
            userId: joinRequest.requesterId,
            title: "Join Request Accepted",
            message: `${user.name} accepted your request to join their workspace as a ${ROLE_LABELS[joinRequest.requester.role]}.`,
            link: "/dashboard",
          },
        });
      });

      return NextResponse.json({ message: "Join request accepted" });
    }

    if (action === "REJECT") {
      await prisma.$transaction(async (tx) => {
        await tx.joinRequest.update({
          where: { id },
          data: { status: "REJECTED" },
        });

        await tx.notification.create({
          data: {
            userId: joinRequest.requesterId,
            title: "Join Request Declined",
            message: `${user.name} declined your join request. You may search and request another Owner.`,
            link: "/dashboard",
          },
        });
      });

      return NextResponse.json({ message: "Join request rejected" });
    }

    return NextResponse.json({ error: "Invalid action. Expected ACCEPT or REJECT." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to process join request" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const joinRequest = await prisma.joinRequest.findUnique({
    where: { id },
    select: { id: true, requesterId: true, status: true },
  });

  if (!joinRequest) {
    return NextResponse.json({ error: "Join request not found" }, { status: 404 });
  }

  if (joinRequest.requesterId !== user.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only cancel your own join requests" },
      { status: 403 },
    );
  }

  if (joinRequest.status !== "PENDING") {
    return NextResponse.json(
      { error: "Only pending join requests can be cancelled" },
      { status: 400 },
    );
  }

  try {
    await prisma.joinRequest.delete({ where: { id } });
    return NextResponse.json({ message: "Join request cancelled" });
  } catch {
    return NextResponse.json({ error: "Failed to cancel join request" }, { status: 500 });
  }
}
