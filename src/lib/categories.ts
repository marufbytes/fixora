import { prisma } from "@/lib/prisma";

export const GLOBAL_DEFAULT_CATEGORIES: readonly {
  name: string;
  description: string;
}[] = [
  {
    name: "Plumbing",
    description: "Water supply, pipes, leaks, drains, and bathroom fixtures",
  },
  {
    name: "Electrical",
    description: "Power, wiring, switches, outlets, lighting, and circuit breakers",
  },
  {
    name: "Carpentry",
    description: "Doors, windows, locks, hinges, cabinets, and woodwork",
  },
  {
    name: "HVAC/AC",
    description: "Air conditioning, ventilation, cooling, and heating systems",
  },
  {
    name: "Appliance",
    description: "Elevator, geyser, kitchen, laundry, and building appliances",
  },
  {
    name: "Cleaning/Pest",
    description: "Sanitation, waste removal, common-area cleaning, and pest control",
  },
  {
    name: "Structural",
    description: "Walls, ceilings, flooring, plaster, paint, and masonry repairs",
  },
  {
    name: "General",
    description: "General facility and apartment maintenance requests",
  },
];

let seededInProcess = false;

/**
 * Ensures the 8 standard global maintenance categories (`organizationId = null`)
 * exist in the database so every Owner workspace and AI triage call has categories out of the box.
 */
export async function ensureGlobalCategories(): Promise<void> {
  if (seededInProcess) return;

  const existingGlobals = await prisma.category.findMany({
    where: { organizationId: null },
    select: { name: true },
  });

  const existingLower = new Set(existingGlobals.map((c) => c.name.trim().toLowerCase()));
  // Treat legacy "HVAC / AC" or "General Maintenance" as distinct only if exact normalized name differs;
  // ensure all 8 canonical global category names exist.
  const missing = GLOBAL_DEFAULT_CATEGORIES.filter(
    (def) => !existingLower.has(def.name.toLowerCase()),
  );

  if (missing.length > 0) {
    await prisma.category.createMany({
      data: missing.map((def) => ({
        name: def.name,
        description: def.description,
        organizationId: null,
      })),
    });
  }

  seededInProcess = true;
}

/**
 * Returns deduplicated maintenance categories available to the given Owner workspace(s),
 * guaranteeing that all standard global categories are present.
 */
export async function listCategoriesForOwners(
  ownerIds: string[],
): Promise<{ id: string; name: string }[]> {
  await ensureGlobalCategories();

  const validOwnerIds = ownerIds.filter(Boolean);
  const rows = await prisma.category.findMany({
    where: {
      OR: [
        { organizationId: null },
        ...(validOwnerIds.length > 0
          ? [{ organization: { ownerId: { in: validOwnerIds } } }]
          : []),
      ],
    },
    orderBy: [{ organizationId: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });

  const seen = new Set<string>();
  const unique: { id: string; name: string }[] = [];
  for (const r of rows) {
    const key = r.name.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ id: r.id, name: r.name });
    }
  }

  return unique.sort((a, b) => a.name.localeCompare(b.name));
}
