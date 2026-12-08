import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSessionUser, getTenantOwnerId, isRole, STAFF_ROLES } from "@/lib/rbac";
import { listOtherUsersReadOnly, listTenantUsers } from "@/lib/user-queries";
import { validatePassword } from "@/lib/validation";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ error: "Forbidden: You are not assigned to an Owner workspace" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const roleParam = searchParams.get("role");
  const scopeParam = searchParams.get("scope");

  if (roleParam && !isRole(roleParam)) {
    return NextResponse.json({ error: "Invalid role filter" }, { status: 400 });
  }

  if (scopeParam === "other") {
    if (user.role !== "OWNER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const otherUsers = await listOtherUsersReadOnly(user.id);
    return NextResponse.json({ otherUsers });
  }

  const users = await listTenantUsers(user, roleParam && isRole(roleParam) ? roleParam : undefined);
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return NextResponse.json({ error: "Forbidden: You are not assigned to an Owner workspace" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
    const role = body?.role === undefined || body?.role === "" ? "RESIDENT" : body.role;
    const organizationId =
      typeof body?.organizationId === "string" && body.organizationId.trim() ? body.organizationId.trim() : null;
    const unitId = typeof body?.unitId === "string" && body.unitId.trim() ? body.unitId.trim() : null;

    if (!name || !email || !password) {
      return NextResponse.json({ error: "Name, email, and password are required" }, { status: 400 });
    }

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }

    if (!isRole(role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    if (role === "OWNER") {
      return NextResponse.json(
        { error: "Owner accounts must register independently and cannot be added under another Owner" },
        { status: 403 },
      );
    }

    const duplicate = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (duplicate) return NextResponse.json({ error: "Email already exists" }, { status: 400 });

    if (organizationId) {
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, ownerId: true },
      });
      if (!org || org.ownerId !== tenantOwnerId) {
        return NextResponse.json({ error: "Forbidden: Organization does not belong to your workspace" }, { status: 403 });
      }
    }

    if (unitId) {
      const unit = await prisma.unit.findUnique({
        where: { id: unitId },
        select: { id: true, building: { select: { ownerId: true } } },
      });
      if (!unit || unit.building.ownerId !== tenantOwnerId) {
        return NextResponse.json({ error: "Forbidden: Unit does not belong to your workspace" }, { status: 403 });
      }
    }

    const isTechnician = role === "TECHNICIAN";
    const created = await prisma.user.create({
      data: {
        name,
        email,
        password: await bcrypt.hash(password, 10),
        phone,
        role,
        ownerId: isTechnician ? null : tenantOwnerId,
        organizationId,
        unitId: role === "RESIDENT" ? unitId : null,
        ...(isTechnician
          ? {
              technicianOwners: {
                create: { ownerId: tenantOwnerId },
              },
            }
          : {}),
      },
      select: { id: true, name: true, email: true, role: true, ownerId: true },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
