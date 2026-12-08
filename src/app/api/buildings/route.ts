import { NextResponse } from "next/server";
import { getSessionUser, getTenantOwnerId, STAFF_ROLES } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ buildings: [] });
  }

  const buildings = await prisma.building.findMany({
    where: { ownerId: tenantOwnerId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      address: true,
      totalFloors: true,
      organizationId: true,
      ownerId: true,
      createdAt: true,
      organization: { select: { id: true, name: true } },
      _count: { select: { units: true, complaints: true } },
    },
  });

  return NextResponse.json({ buildings });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!STAFF_ROLES.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ error: "Forbidden: You are not assigned to an Owner workspace" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const address = typeof body?.address === "string" ? body.address.trim() : "";
    const totalFloorsRaw = Number(body?.totalFloors ?? 1);
    const totalFloors = Number.isInteger(totalFloorsRaw) && totalFloorsRaw >= 1 ? totalFloorsRaw : 1;
    let organizationId =
      typeof body?.organizationId === "string" && body.organizationId.trim()
        ? body.organizationId.trim()
        : null;

    if (!name || !address) {
      return NextResponse.json({ error: "Building name and address are required" }, { status: 400 });
    }

    if (organizationId) {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, ownerId: true },
      });
      if (!org) {
        return NextResponse.json({ error: "Selected organization not found" }, { status: 404 });
      }
      if (org.ownerId !== tenantOwnerId) {
        return NextResponse.json({ error: "Forbidden: Organization does not belong to your workspace" }, { status: 403 });
      }
    } else if (user.role === "MANAGER") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { organizationId: true, organization: { select: { ownerId: true } } },
      });
      if (dbUser?.organizationId && dbUser.organization?.ownerId === tenantOwnerId) {
        organizationId = dbUser.organizationId;
      }
    }

    // Parse optional initial units array: [{ unitNumber, floor }]
    const rawUnits = Array.isArray(body?.units) ? body.units : [];
    const cleanUnits: { unitNumber: string; floor: string }[] = [];
    const seenUnitNumbers = new Set<string>();

    for (const item of rawUnits) {
      if (!item || typeof item !== "object") continue;
      const unitNumber =
        typeof item.unitNumber === "string" || typeof item.unitNumber === "number"
          ? String(item.unitNumber).trim()
          : "";
      const floor =
        typeof item.floor === "string" || typeof item.floor === "number"
          ? String(item.floor).trim()
          : "";

      // Skip completely empty rows
      if (!unitNumber && !floor) continue;

      if (!unitNumber || !floor) {
        return NextResponse.json(
          { error: "Each initial unit must include both Unit Number and Floor" },
          { status: 400 },
        );
      }

      const key = unitNumber.toLowerCase();
      if (seenUnitNumbers.has(key)) {
        return NextResponse.json(
          { error: `Duplicate unit number "${unitNumber}" in initial units` },
          { status: 400 },
        );
      }
      seenUnitNumbers.add(key);
      cleanUnits.push({ unitNumber, floor });
    }

    const building = await prisma.$transaction(async (tx) => {
      const created = await tx.building.create({
        data: {
          name,
          address,
          totalFloors,
          organizationId,
          ownerId: tenantOwnerId,
        },
        select: { id: true },
      });

      if (cleanUnits.length > 0) {
        await tx.unit.createMany({
          data: cleanUnits.map((u) => ({
            buildingId: created.id,
            unitNumber: u.unitNumber,
            floor: u.floor,
          })),
        });
      }

      return tx.building.findUniqueOrThrow({
        where: { id: created.id },
        select: {
          id: true,
          name: true,
          address: true,
          totalFloors: true,
          organizationId: true,
          ownerId: true,
          createdAt: true,
          organization: { select: { id: true, name: true } },
          _count: { select: { units: true, complaints: true } },
        },
      });
    });

    return NextResponse.json({ building }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create building" }, { status: 500 });
  }
}
