import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { profileSelect } from "@/app/api/profile/route";
import SettingsManager, {
  type LinkedWorkspaceInfo,
  type UserProfileData,
} from "@/components/dashboard/SettingsManager";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const sessionUser = await requireRole();

  const row = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: profileSelect,
  });

  if (!row) redirect("/login");

  const linkedWorkspaces: LinkedWorkspaceInfo[] = [];

  if (row.role === "TECHNICIAN") {
    const seen = new Set<string>();
    for (const link of row.technicianOwners) {
      if (!seen.has(link.owner.id)) {
        seen.add(link.owner.id);
        linkedWorkspaces.push({
          ownerId: link.owner.id,
          ownerName: link.owner.name,
          ownerEmail: link.owner.email,
          organizationName: link.owner.ownedOrganizations[0]?.name ?? null,
        });
      }
    }
    if (row.owner && !seen.has(row.owner.id)) {
      linkedWorkspaces.push({
        ownerId: row.owner.id,
        ownerName: row.owner.name,
        ownerEmail: row.owner.email,
        organizationName: row.owner.ownedOrganizations[0]?.name ?? null,
      });
    }
  } else if (row.role !== "OWNER" && row.owner) {
    linkedWorkspaces.push({
      ownerId: row.owner.id,
      ownerName: row.owner.name,
      ownerEmail: row.owner.email,
      organizationName:
        row.organization?.name ?? row.owner.ownedOrganizations[0]?.name ?? null,
    });
  }

  let workspaceLabel = "Not linked";
  if (row.role === "OWNER") {
    const orgNames = row.ownedOrganizations.map((o) => o.name);
    workspaceLabel = orgNames.length > 0 ? orgNames.join(", ") : "Independent Owner";
  } else if (row.role === "TECHNICIAN") {
    if (linkedWorkspaces.length === 1) {
      const ws = linkedWorkspaces[0];
      workspaceLabel = ws.organizationName
        ? `${ws.organizationName} (${ws.ownerName})`
        : ws.ownerName;
    } else if (linkedWorkspaces.length > 1) {
      workspaceLabel = `${linkedWorkspaces.length} Owners (${linkedWorkspaces.map((w) => w.ownerName).join(", ")})`;
    }
  } else if (linkedWorkspaces[0]) {
    const ws = linkedWorkspaces[0];
    workspaceLabel = ws.organizationName
      ? `${ws.organizationName} (${ws.ownerName})`
      : ws.ownerName;
  }

  const profile: UserProfileData = {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    workspaceLabel,
    unitSummary: row.unit
      ? `${row.unit.building.name}, Unit ${row.unit.unitNumber} (Floor ${row.unit.floor})`
      : null,
    linkedWorkspaces,
  };

  return <SettingsManager profile={profile} />;
}
