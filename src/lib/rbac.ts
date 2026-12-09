import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ROLES, ROLE_LABELS, isRole, type Role } from "@/lib/roles";

export { ROLES, ROLE_LABELS, isRole };
export type { Role };

export const STAFF_ROLES: readonly Role[] = ["OWNER", "MANAGER"];
export const OWNER_ONLY: readonly Role[] = ["OWNER"];
export const COMPLAINT_SUBMITTERS: readonly Role[] = ["RESIDENT", "MANAGER", "OWNER"];

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  ownerId: string | null;
  technicianOwnerIds: string[];
}

/**
 * Returns the active tenant root OWNER id for single-owner roles (OWNER, MANAGER, RESIDENT),
 * or the first linked ownerId for TECHNICIAN when a single fallback id is needed.
 */
export function getTenantOwnerId(user: {
  id: string;
  role: Role;
  ownerId: string | null;
  technicianOwnerIds?: string[];
}): string | null {
  if (user.role === "OWNER") return user.id;
  if (user.role === "TECHNICIAN") {
    return user.technicianOwnerIds?.[0] ?? user.ownerId ?? null;
  }
  return user.ownerId;
}

/** Returns all Owner IDs a Technician is linked to (TechnicianOwner + legacy ownerId). */
export function getTechnicianOwnerIds(user: {
  role: Role;
  ownerId: string | null;
  technicianOwnerIds?: string[];
}): string[] {
  if (user.role !== "TECHNICIAN") return [];
  return Array.from(
    new Set([
      ...(user.technicianOwnerIds ?? []),
      ...(user.ownerId ? [user.ownerId] : []),
    ]),
  );
}

/** True when the user belongs to at least one workspace (Owners always true; Technicians if >= 1 link). */
export function hasAssignedWorkspace(user: {
  id: string;
  role: Role;
  ownerId: string | null;
  technicianOwnerIds?: string[];
}): boolean {
  if (user.role === "OWNER") return true;
  if (user.role === "TECHNICIAN") {
    return getTechnicianOwnerIds(user).length > 0;
  }
  return Boolean(user.ownerId);
}

/** True when a non-OWNER user has not yet joined any Owner's workspace. */
export function isUnassignedUser(user: {
  id: string;
  role: Role;
  ownerId: string | null;
  technicianOwnerIds?: string[];
}): boolean {
  return !hasAssignedWorkspace(user);
}

/** Returns the signed-in user from the NextAuth JWT session, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | {
        id?: string;
        name?: string | null;
        email?: string | null;
        role?: unknown;
        ownerId?: string | null;
        technicianOwnerIds?: unknown;
      }
    | undefined;
  if (!user?.id || !isRole(user.role)) return null;
  const techIds = Array.isArray(user.technicianOwnerIds)
    ? user.technicianOwnerIds.filter((v): v is string => typeof v === "string")
    : [];
  return {
    id: user.id,
    name: user.name ?? user.email ?? "User",
    email: user.email ?? "",
    role: user.role,
    ownerId: typeof user.ownerId === "string" ? user.ownerId : null,
    technicianOwnerIds: techIds,
  };
}

/**
 * Server-side route guard. Signed-out users go to /login;
 * signed-in users without an allowed role go back to /dashboard.
 */
export async function requireRole(allowed: readonly Role[] = ROLES): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!allowed.includes(user.role)) redirect("/dashboard");
  return user;
}

/**
 * Prisma `where` clause limiting complaints strictly to what the role may see:
 * - TECHNICIAN: tickets assigned to them across ALL Owners they are linked with.
 * - RESIDENT: tickets submitted by them inside their single Owner workspace.
 * - MANAGER / OWNER: all tickets inside their active tenantOwnerId.
 */
export function complaintScope(user: SessionUser): Record<string, unknown> {
  if (user.role === "TECHNICIAN") {
    const linkedOwners = getTechnicianOwnerIds(user);
    if (linkedOwners.length === 0) {
      return { id: "__unassigned__" };
    }
    return {
      technicianId: user.id,
      OR: [
        { building: { ownerId: { in: linkedOwners } } },
        { unit: { building: { ownerId: { in: linkedOwners } } } },
      ],
    };
  }

  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    return { id: "__unassigned__" };
  }

  const tenantFilter = {
    OR: [
      { building: { ownerId: tenantOwnerId } },
      { unit: { building: { ownerId: tenantOwnerId } } },
    ],
  };

  if (user.role === "RESIDENT") {
    return { residentId: user.id, ...tenantFilter };
  }
  return tenantFilter;
}

export type NavIconName =
  | "dashboard"
  | "complaints"
  | "newComplaint"
  | "explore"
  | "notifications"
  | "organizations"
  | "buildings"
  | "users"
  | "categories"
  | "reports"
  | "settings"
  | "joinOwner";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconName;
  roles: readonly Role[];
  requiresTenant?: boolean;
}

export interface NavSection {
  title: string;
  items: Omit<NavItem, "roles" | "requiresTenant">[];
}

const NAV_CONFIG: { title: string; items: NavItem[] }[] = [
  {
    title: "GENERAL",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "dashboard", roles: ROLES },
      { label: "Complaints", href: "/dashboard/complaints", icon: "complaints", roles: ROLES, requiresTenant: true },
      {
        label: "New Complaint",
        href: "/dashboard/complaints/new",
        icon: "newComplaint",
        roles: COMPLAINT_SUBMITTERS,
        requiresTenant: true,
      },
      {
        label: "Browse Issues",
        href: "/dashboard/explore",
        icon: "explore",
        roles: ["TECHNICIAN"],
      },
      {
        label: "Join Another Owner",
        href: "/dashboard/join-owner",
        icon: "joinOwner",
        roles: ["TECHNICIAN"],
        requiresTenant: true,
      },
      { label: "Notifications", href: "/dashboard/notifications", icon: "notifications", roles: ROLES },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Organizations", href: "/dashboard/organizations", icon: "organizations", roles: OWNER_ONLY },
      { label: "Buildings", href: "/dashboard/buildings", icon: "buildings", roles: STAFF_ROLES, requiresTenant: true },
      { label: "Users", href: "/dashboard/users", icon: "users", roles: STAFF_ROLES, requiresTenant: true },
      { label: "Reports", href: "/dashboard/reports", icon: "reports", roles: STAFF_ROLES, requiresTenant: true },
    ],
  },
  {
    title: "ACCOUNT",
    items: [{ label: "Settings", href: "/dashboard/settings", icon: "settings", roles: ROLES }],
  },
];

/** Navigation visible to a role (serializable, safe to pass to client components). */
export function getNavForRole(role: Role, hasTenant = true): NavSection[] {
  return NAV_CONFIG.map((section) => ({
    title: section.title,
    items: section.items
      .filter((item) => item.roles.includes(role) && (!item.requiresTenant || hasTenant))
      .map(({ label, href, icon }) => ({ label, href, icon })),
  })).filter((section) => section.items.length > 0);
}
