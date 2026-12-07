"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { formatDate } from "@/components/ui/Badges";
import type {
  OtherUserReadOnlyItem,
  PendingJoinRequestItem,
  UserListItem,
} from "@/lib/user-queries";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { PASSWORD_POLICY_MESSAGE, validatePassword } from "@/lib/validation";

export interface BuildingUnitOption {
  id: string;
  name: string;
  units: { id: string; unitNumber: string; floor: string }[];
}

export interface UserOrganizationOption {
  id: string;
  name: string;
}

type MainSectionTab = "TEAM" | "REQUESTS" | "OTHER";

const ROLE_TABS: ("ALL" | Role)[] = ["ALL", "RESIDENT", "TECHNICIAN", "MANAGER", "OWNER"];

const ROLE_STYLES: Record<Role, string> = {
  RESIDENT: "bg-blue-50 text-blue-700",
  TECHNICIAN: "bg-amber-50 text-amber-700",
  MANAGER: "bg-violet-50 text-violet-700",
  OWNER: "bg-emerald-50 text-emerald-700",
};

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200";

export default function UserManager({
  users,
  otherUsers = [],
  joinRequests = [],
  buildings,
  organizations,
  currentUserId,
  currentRole,
}: {
  users: UserListItem[];
  otherUsers?: OtherUserReadOnlyItem[];
  joinRequests?: PendingJoinRequestItem[];
  buildings: BuildingUnitOption[];
  organizations: UserOrganizationOption[];
  currentUserId: string;
  currentRole: Role;
}) {
  const router = useRouter();
  const isOwner = currentRole === "OWNER";

  const [sectionTab, setSectionTab] = useState<MainSectionTab>("TEAM");
  const [tab, setTab] = useState<"ALL" | Role>("ALL");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserListItem | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "RESIDENT" as Role,
    organizationId: "",
    buildingId: "",
    unitId: "",
  });
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Accept join request modal state
  const [acceptingRequest, setAcceptingRequest] = useState<PendingJoinRequestItem | null>(null);
  const [acceptOrgId, setAcceptOrgId] = useState("");
  const [acceptBuildingId, setAcceptBuildingId] = useState("");
  const [acceptUnitId, setAcceptUnitId] = useState("");
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [requestError, setRequestError] = useState("");

  // Owners/Managers can only create RESIDENT, TECHNICIAN, or MANAGER under the tenant Owner
  const assignableRoles: Role[] = ["RESIDENT", "TECHNICIAN", "MANAGER"];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (tab === "ALL" || u.role === tab) &&
        (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
    );
  }, [users, tab, query]);

  const filteredOtherUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return otherUsers.filter(
      (u) =>
        (tab === "ALL" || u.role === tab) &&
        (!q || u.name.toLowerCase().includes(q) || u.organizationOrStatus.toLowerCase().includes(q)),
    );
  }, [otherUsers, tab, query]);

  const counts = useMemo(() => {
    const source = sectionTab === "OTHER" ? otherUsers : users;
    const map: Record<string, number> = { ALL: source.length };
    for (const u of source) map[u.role] = (map[u.role] ?? 0) + 1;
    return map;
  }, [users, otherUsers, sectionTab]);

  const unitsForBuilding = buildings.find((b) => b.id === form.buildingId)?.units ?? [];
  const acceptUnitsForBuilding =
    buildings.find((b) => b.id === acceptBuildingId)?.units ?? [];

  // Strict UI isolation rules: never edit/delete yourself, any OWNER, or users outside your tenant
  function canManage(u: UserListItem) {
    if (u.id === currentUserId) return false;
    if (u.role === "OWNER") return false;
    return true;
  }

  function canDelete(u: UserListItem) {
    if (u.id === currentUserId) return false;
    if (u.role === "OWNER") return false;
    return currentRole === "OWNER" || u.role === "RESIDENT" || u.role === "TECHNICIAN";
  }

  function openCreate() {
    setEditing(null);
    setForm({
      name: "",
      email: "",
      password: "",
      phone: "",
      role: "RESIDENT",
      organizationId: organizations[0]?.id ?? "",
      buildingId: "",
      unitId: "",
    });
    setError("");
    setPasswordError("");
    setModalOpen(true);
  }

  function openEdit(u: UserListItem) {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: "",
      phone: u.phone ?? "",
      role: u.role,
      organizationId: u.organizationId ?? "",
      buildingId: u.buildingId ?? "",
      unitId: u.unitId ?? "",
    });
    setError("");
    setPasswordError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (loading) return;
    setModalOpen(false);
    setEditing(null);
    setError("");
    setPasswordError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPasswordError("");

    if (!editing) {
      const pwCheck = validatePassword(form.password);
      if (!pwCheck.valid) {
        setPasswordError(pwCheck.error ?? PASSWORD_POLICY_MESSAGE);
        return;
      }
    }

    setLoading(true);

    const unitId = form.role === "RESIDENT" ? form.unitId || null : null;
    const payload = editing
      ? {
          name: form.name,
          phone: form.phone,
          role: form.role,
          organizationId: form.organizationId || null,
          unitId,
        }
      : {
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          role: form.role,
          organizationId: form.organizationId || null,
          unitId,
        };

    try {
      const res = await fetch(editing ? `/api/users/${editing.id}` : "/api/users", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save user");
        setLoading(false);
        return;
      }
      setLoading(false);
      setModalOpen(false);
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network error while saving user");
      setLoading(false);
    }
  }

  async function handleDelete(u: UserListItem) {
    if (!window.confirm(`Delete user "${u.name}" (${u.email})? This cannot be undone.`)) return;
    setDeletingId(u.id);
    try {
      const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) window.alert(data.error || "Failed to delete user");
      else router.refresh();
    } catch {
      window.alert("Network error while deleting user");
    }
    setDeletingId(null);
  }

  function openAcceptModal(req: PendingJoinRequestItem) {
    setAcceptingRequest(req);
    setAcceptOrgId(organizations[0]?.id ?? "");
    const initialBld = req.buildingId ?? buildings[0]?.id ?? "";
    setAcceptBuildingId(initialBld);
    const firstUnit = buildings.find((b) => b.id === initialBld)?.units[0]?.id ?? "";
    setAcceptUnitId(req.requestedRole === "RESIDENT" ? firstUnit : "");
    setRequestError("");
  }

  async function handleConfirmAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptingRequest) return;
    setRequestError("");
    setProcessingRequestId(acceptingRequest.id);

    try {
      const res = await fetch(`/api/join-requests/${acceptingRequest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ACCEPT",
          organizationId: acceptOrgId || null,
          unitId: acceptingRequest.requestedRole === "RESIDENT" ? acceptUnitId || null : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestError(data.error || "Failed to accept request");
        setProcessingRequestId(null);
        return;
      }
      setProcessingRequestId(null);
      setAcceptingRequest(null);
      router.refresh();
    } catch {
      setRequestError("Network error while accepting request");
      setProcessingRequestId(null);
    }
  }

  async function handleRejectRequest(req: PendingJoinRequestItem) {
    if (!window.confirm(`Decline join request from "${req.requesterName}"?`)) return;
    setProcessingRequestId(req.id);
    try {
      const res = await fetch(`/api/join-requests/${req.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REJECT" }),
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || "Failed to reject join request");
      } else {
        router.refresh();
      }
    } catch {
      window.alert("Network error while rejecting join request");
    }
    setProcessingRequestId(null);
  }

  return (
    <>
      <PageHeader
        title="Users & Team Directory"
        subtitle={
          isOwner
            ? "Manage your workspace team & residents, review incoming join requests, or view the platform directory."
            : "Manage residents and technicians assigned to your Owner's workspace."
        }
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add User
          </button>
        }
      />

      {/* Owner Top-Level Workspace Isolation Tabs */}
      {isOwner && (
        <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setSectionTab("TEAM")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              sectionTab === "TEAM"
                ? "bg-[#0F172A] text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            My Team &amp; Residents
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px]">
              {users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSectionTab("REQUESTS")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              sectionTab === "REQUESTS"
                ? "bg-[#0F172A] text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Join Requests
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                joinRequests.length > 0
                  ? "bg-amber-400 text-slate-950"
                  : sectionTab === "REQUESTS"
                    ? "bg-white/15 text-white"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              {joinRequests.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSectionTab("OTHER")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              sectionTab === "OTHER"
                ? "bg-[#0F172A] text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Other Users (Read-Only)
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
              {otherUsers.length}
            </span>
          </button>
        </div>
      )}

      {/* TAB 1: MY TEAM & RESIDENTS */}
      {sectionTab === "TEAM" && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1">
              {ROLE_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === t ? "bg-[#2563EB] text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t === "ALL" ? "All" : ROLE_LABELS[t]}{" "}
                  <span className="opacity-70">({counts[t] ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search my team by name or email"
                aria-label="Search users"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No workspace members found"
              description="Add a resident, technician, or manager directly, or accept a pending join request."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Name &amp; Email</th>
                    <th className="px-4 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Phone</th>
                    <th className="px-4 py-2.5 font-medium">Unit / Workload</th>
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {u.name}{" "}
                          {u.id === currentUserId && (
                            <span className="text-xs font-normal text-slate-400">(you)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_STYLES[u.role]}`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.phone ?? <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.role === "RESIDENT" ? (
                          u.unitNumber ? (
                            <span>
                              {u.buildingName}{" "}
                              <span className="text-slate-400">· Unit {u.unitNumber}</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">No unit assigned</span>
                          )
                        ) : u.role === "TECHNICIAN" ? (
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              u.activeAssignedCount > 0
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {u.activeAssignedCount} active{" "}
                            {u.activeAssignedCount === 1 ? "task" : "tasks"}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">
                            {u.organizationName ?? "Workspace Staff"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canManage(u) && (
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Edit user"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete(u) && (
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              disabled={deletingId === u.id}
                              title="Delete user"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            >
                              {deletingId === u.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
                          {!canManage(u) && !canDelete(u) && (
                            <span className="text-xs text-slate-400">Protected</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: JOIN REQUESTS (OWNER ONLY) */}
      {isOwner && sectionTab === "REQUESTS" && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pending Join Requests</h2>
              <p className="text-xs text-slate-500">
                Approve self-registered residents, managers, and technicians requesting to join your workspace.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {joinRequests.length} pending
            </span>
          </div>

          {joinRequests.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="No pending join requests"
              description="When residents, technicians, or managers send a request to join your workspace, it will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Applicant</th>
                    <th className="px-4 py-2.5 font-medium">Requested Role</th>
                    <th className="px-4 py-2.5 font-medium">Preferred Building</th>
                    <th className="px-4 py-2.5 font-medium">Message</th>
                    <th className="px-4 py-2.5 font-medium">Requested</th>
                    <th className="px-4 py-2.5 text-right font-medium">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {joinRequests.map((req) => {
                    const busy = processingRequestId === req.id;
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{req.requesterName}</p>
                          <p className="text-xs text-slate-500">{req.requesterEmail}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_STYLES[req.requestedRole]}`}
                          >
                            {ROLE_LABELS[req.requestedRole]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {req.buildingName ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                              <Building2 className="h-3.5 w-3.5 text-slate-400" />
                              {req.buildingName}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Any</span>
                          )}
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-3 text-xs text-slate-600">
                          {req.message ?? <span className="text-slate-400">—</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {formatDate(req.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openAcceptModal(req)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" /> Accept
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRejectRequest(req)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <X className="h-3.5 w-3.5" />
                              )}
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: OTHER USERS (READ-ONLY DIRECTORY — ZERO EDIT/DELETE & ZERO PRIVATE LEAKS) */}
      {isOwner && sectionTab === "OTHER" && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {ROLE_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === t ? "bg-[#2563EB] text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t === "ALL" ? "All" : ROLE_LABELS[t]}{" "}
                  <span className="opacity-70">({counts[t] ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or organization"
                aria-label="Search other users"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-xs text-slate-600">
            <Shield className="h-3.5 w-3.5 text-blue-600" />
            Read-only directory of users outside your workspace. Private contact details, units, and management actions are restricted.
          </div>

          {filteredOtherUsers.length === 0 ? (
            <EmptyState
              icon={Eye}
              title="No external users found"
              description="Other Owners and unassigned users on Fixora appear here in read-only mode."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Name</th>
                    <th className="px-4 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Organization / Status</th>
                    <th className="px-4 py-2.5 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOtherUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_STYLES[u.role]}`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {u.organizationOrStatus}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatDate(u.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? "Edit Workspace Member" : "Add User to Workspace"}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="u-name" className="block text-sm font-medium text-slate-700">
                    Full name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="u-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="u-phone" className="block text-sm font-medium text-slate-700">
                    Phone
                  </label>
                  <input
                    id="u-phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Optional"
                    className={inputClass}
                  />
                </div>
              </div>

              {!editing && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="u-email" className="block text-sm font-medium text-slate-700">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="u-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="u-pass" className="block text-sm font-medium text-slate-700">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="u-pass"
                      type="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => {
                        setForm({ ...form, password: e.target.value });
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="Min. 6 chars & 1 uppercase"
                      className={`${inputClass} ${passwordError ? "border-red-400 focus:border-red-500 focus:ring-red-200" : ""}`}
                    />
                    {passwordError ? (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {passwordError}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">{PASSWORD_POLICY_MESSAGE}</p>
                    )}
                  </div>
                </div>
              )}
              {editing && (
                <p className="text-xs text-slate-500">
                  Email: {editing.email} (cannot be changed here)
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="u-role" className="block text-sm font-medium text-slate-700">
                    Role
                  </label>
                  <select
                    id="u-role"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                    className={inputClass}
                  >
                    {assignableRoles.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="u-org" className="block text-sm font-medium text-slate-700">
                    Organization
                  </label>
                  <select
                    id="u-org"
                    value={form.organizationId}
                    onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">None</option>
                    {organizations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.role === "RESIDENT" && (
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="u-building" className="block text-sm font-medium text-slate-700">
                      Building
                    </label>
                    <select
                      id="u-building"
                      value={form.buildingId}
                      onChange={(e) =>
                        setForm({ ...form, buildingId: e.target.value, unitId: "" })
                      }
                      className={inputClass}
                    >
                      <option value="">Select building</option>
                      {buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="u-unit" className="block text-sm font-medium text-slate-700">
                      Unit
                    </label>
                    <select
                      id="u-unit"
                      value={form.unitId}
                      disabled={!form.buildingId}
                      onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">
                        {form.buildingId ? "Select unit" : "Choose building first"}
                      </option>
                      {unitsForBuilding.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitNumber} (Floor {u.floor})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={loading}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Save Changes" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Accept Join Request Modal */}
      {acceptingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Accept {acceptingRequest.requesterName}
                </h3>
                <p className="text-xs text-slate-500">
                  Joining as <strong>{ROLE_LABELS[acceptingRequest.requestedRole]}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => !processingRequestId && setAcceptingRequest(null)}
                aria-label="Close"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAccept} className="space-y-4 p-5">
              {requestError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {requestError}
                </p>
              )}

              <div className="space-y-1.5">
                <label htmlFor="acc-org" className="block text-sm font-medium text-slate-700">
                  Link to Organization
                </label>
                <select
                  id="acc-org"
                  value={acceptOrgId}
                  onChange={(e) => setAcceptOrgId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {organizations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>

              {acceptingRequest.requestedRole === "RESIDENT" && (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Assign Building &amp; Apartment Unit (Optional)
                  </p>
                  <div className="space-y-1.5">
                    <label htmlFor="acc-bld" className="block text-xs font-medium text-slate-600">
                      Building
                    </label>
                    <select
                      id="acc-bld"
                      value={acceptBuildingId}
                      onChange={(e) => {
                        const nextBld = e.target.value;
                        setAcceptBuildingId(nextBld);
                        const firstU =
                          buildings.find((b) => b.id === nextBld)?.units[0]?.id ?? "";
                        setAcceptUnitId(firstU);
                      }}
                      className={inputClass}
                    >
                      <option value="">Select building</option>
                      {buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="acc-unit" className="block text-xs font-medium text-slate-600">
                      Unit
                    </label>
                    <select
                      id="acc-unit"
                      value={acceptUnitId}
                      disabled={!acceptBuildingId}
                      onChange={(e) => setAcceptUnitId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">
                        {acceptBuildingId ? "No unit / Assign later" : "Select building first"}
                      </option>
                      {acceptUnitsForBuilding.map((u) => (
                        <option key={u.id} value={u.id}>
                          Unit {u.unitNumber} (Floor {u.floor})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={Boolean(processingRequestId)}
                  onClick={() => setAcceptingRequest(null)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(processingRequestId)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {processingRequestId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Confirm &amp; Add to Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
