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
}

/** Returns the active tenant root OWNER id, or null if the user is unassigned. */
export function getTenantOwnerId(user: { id: string; role: Role; ownerId: string | null }): string | null {
  return user.role === "OWNER" ? user.id : user.ownerId;
}

/** True when a non-OWNER user has not yet joined an Owner's workspace. */
export function isUnassignedUser(user: { role: Role; ownerId: string | null }): boolean {
  return user.role !== "OWNER" && !user.ownerId;
}

/** Returns the signed-in user from the NextAuth JWT session, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id?: string; name?: string | null; email?: string | null; role?: unknown; ownerId?: string | null }
    | undefined;
  if (!user?.id || !isRole(user.role)) return null;
  return {
    id: user.id,
    name: user.name ?? user.email ?? "User",
    email: user.email ?? "",
    role: user.role,
    ownerId: typeof user.ownerId === "string" ? user.ownerId : null,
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
 * Prisma `where` clause limiting complaints strictly to the active tenant and role.
 * If a non-OWNER user has no ownerId (unassigned), returns an impossible filter for Manager
 * or scopes strictly to own tickets within assigned tenant.
 */
export function complaintScope(user: SessionUser): Record<string, unknown> {
  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    // Unassigned users cannot view any tenant complaints.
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
  if (user.role === "TECHNICIAN") {
    return { technicianId: user.id, ...tenantFilter };
  }
  // OWNER and MANAGER see all complaints strictly inside their tenantOwnerId.
  return tenantFilter;
}

export type NavIconName =
  | "dashboard"
  | "complaints"
  | "newComplaint"
  | "notifications"
  | "organizations"
  | "buildings"
  | "users"
  | "categories"
  | "reports"
  | "settings";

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
      { label: "Notifications", href: "/dashboard/notifications", icon: "notifications", roles: ROLES },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Organizations", href: "/dashboard/organizations", icon: "organizations", roles: OWNER_ONLY },
      { label: "Buildings", href: "/dashboard/buildings", icon: "buildings", roles: STAFF_ROLES, requiresTenant: true },
      { label: "Users", href: "/dashboard/users", icon: "users", roles: STAFF_ROLES, requiresTenant: true },
      { label: "Categories", href: "/dashboard/categories", icon: "categories", roles: STAFF_ROLES, requiresTenant: true },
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
