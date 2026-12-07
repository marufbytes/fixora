import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";

  const where = q
    ? {
        role: "OWNER" as const,
        OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
          {
            ownedOrganizations: {
              some: { name: { contains: q, mode: "insensitive" as const } },
            },
          },
          {
            buildings: {
              some: {
                OR: [
                  { name: { contains: q, mode: "insensitive" as const } },
                  { address: { contains: q, mode: "insensitive" as const } },
                ],
              },
            },
          },
        ],
      }
    : { role: "OWNER" as const };

  const rows = await prisma.user.findMany({
    where,
    orderBy: { name: "asc" },
    take: 50,
    select: {
      id: true,
      name: true,
      email: true,
      ownedOrganizations: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, address: true },
      },
      buildings: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, address: true },
      },
    },
  });

  return NextResponse.json({
    owners: rows.map((o) => ({
      id: o.id,
      name: o.name,
      email: o.email,
      organizations: o.ownedOrganizations,
      buildings: o.buildings,
    })),
  });
}
