"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  Loader2,
  Mail,
  Search,
  Send,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { formatDate } from "@/components/ui/Badges";
import { ROLE_LABELS, type Role } from "@/lib/roles";

export interface DirectoryOwnerItem {
  id: string;
  name: string;
  email: string;
  organizations: { id: string; name: string; address: string | null }[];
  buildings: { id: string; name: string; address: string }[];
}

export interface MyJoinRequestItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  organizationName: string | null;
  buildingName: string | null;
  requestedRole: Role;
  message: string | null;
  status: string;
  createdAt: string;
}

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200";

export default function FindOwnerPanel({
  viewerName,
  viewerRole,
  owners,
  myRequests,
  linkedOwnerIds = [],
}: {
  viewerName: string;
  viewerRole: Role;
  owners: DirectoryOwnerItem[];
  myRequests: MyJoinRequestItem[];
  linkedOwnerIds?: string[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedOwner, setSelectedOwner] = useState<DirectoryOwnerItem | null>(null);
  const [buildingId, setBuildingId] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const linkedSet = useMemo(() => new Set(linkedOwnerIds), [linkedOwnerIds]);

  const pendingOwnerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of myRequests) {
      if (r.status === "PENDING") ids.add(r.ownerId);
    }
    return ids;
  }, [myRequests]);

  const filteredOwners = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return owners;
    return owners.filter((o) => {
      const orgText = o.organizations.map((org) => `${org.name} ${org.address ?? ""}`).join(" ");
      const bldText = o.buildings.map((b) => `${b.name} ${b.address}`).join(" ");
      return `${o.name} ${o.email} ${orgText} ${bldText}`.toLowerCase().includes(q);
    });
  }, [owners, query]);

  function openRequestModal(owner: DirectoryOwnerItem) {
    setSelectedOwner(owner);
    setBuildingId(owner.buildings[0]?.id ?? "");
    setMessage("");
    setError("");
    setSuccess("");
  }

  function closeModal() {
    if (submitting) return;
    setSelectedOwner(null);
    setError("");
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOwner) return;
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/join-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId: selectedOwner.id,
          buildingId: buildingId || null,
          message: message.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send join request");
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setSuccess(`Join request sent to ${selectedOwner.name}. You will be notified once reviewed.`);
      setSelectedOwner(null);
      router.refresh();
    } catch {
      setError("Network error while sending join request");
      setSubmitting(false);
    }
  }

  async function handleCancelRequest(reqItem: MyJoinRequestItem) {
    if (!window.confirm(`Cancel your pending join request to ${reqItem.ownerName}?`)) {
      return;
    }
    setCancellingId(reqItem.id);
    setSuccess("");
    try {
      const res = await fetch(`/api/join-requests/${reqItem.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || "Failed to cancel join request");
        setCancellingId(null);
        return;
      }
      setCancellingId(null);
      setSuccess(`Cancelled join request to ${reqItem.ownerName}.`);
      router.refresh();
    } catch {
      window.alert("Network error while cancelling join request");
      setCancellingId(null);
    }
  }

  const firstName = viewerName.split(" ")[0] || viewerName;
  const isMultiOwnerTech = viewerRole === "TECHNICIAN" && linkedSet.size > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          isMultiOwnerTech
            ? "Join Additional Owners"
            : `Welcome, ${firstName} — Find & Join an Owner`
        }
        subtitle={
          isMultiOwnerTech
            ? `You currently work with ${linkedSet.size} property ${linkedSet.size === 1 ? "Owner" : "Owners"}. Technicians can collaborate across multiple Owners simultaneously — search below to request to join another Owner's team.`
            : `Your ${ROLE_LABELS[viewerRole]} account is not yet linked to a property Owner. Search for your Owner, Organization, or Building below and send a join request.`
        }
      />

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Existing Join Requests Status */}
      {myRequests.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">My Join Requests</h2>
            <span className="text-xs text-slate-500">{myRequests.length} total</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {myRequests.map((req) => (
              <li key={req.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{req.ownerName}</p>
                    <span className="text-xs text-slate-400">({req.ownerEmail})</span>
                    {req.organizationName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        <Landmark className="h-3 w-3" /> {req.organizationName}
                      </span>
                    )}
                    {req.buildingName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">
                        <Building2 className="h-3 w-3" /> {req.buildingName}
                      </span>
                    )}
                  </div>
                  {req.message && <p className="mt-0.5 text-xs text-slate-600">&ldquo;{req.message}&rdquo;</p>}
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Requested as {ROLE_LABELS[req.requestedRole]} · {formatDate(req.createdAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {req.status === "PENDING" && (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                        <Clock className="h-3.5 w-3.5" /> Pending Approval
                      </span>
                      <button
                        type="button"
                        disabled={cancellingId === req.id}
                        onClick={() => handleCancelRequest(req)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        {cancellingId === req.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        Cancel Request
                      </button>
                    </>
                  )}
                  {req.status === "ACCEPTED" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accepted
                    </span>
                  )}
                  {req.status === "REJECTED" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">
                      <XCircle className="h-3.5 w-3.5" /> Declined
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Search Owners Directory */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Find an Organization Owner</h2>
            <p className="text-xs text-slate-500">
              Search by Owner name, email, organization name, or building name/address.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search owners, organizations, buildings..."
              aria-label="Search owners"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>
        </div>

        {filteredOwners.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="No matching Owners found"
            description="Try searching with a different Owner name, email, organization, or building."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
            {filteredOwners.map((owner) => {
              const isJoined = linkedSet.has(owner.id);
              const isPending = pendingOwnerIds.has(owner.id);
              return (
                <div
                  key={owner.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4 transition-colors hover:border-blue-200 hover:bg-white"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-slate-900">{owner.name}</h3>
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {owner.email}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        Owner
                      </span>
                    </div>

                    {owner.organizations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {owner.organizations.map((org) => (
                          <span
                            key={org.id}
                            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200"
                          >
                            <Landmark className="h-3 w-3 text-blue-600" />
                            {org.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {owner.buildings.length > 0 ? (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          Buildings ({owner.buildings.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {owner.buildings.slice(0, 4).map((b) => (
                            <span
                              key={b.id}
                              className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700"
                            >
                              <Building2 className="h-3 w-3" />
                              {b.name}
                            </span>
                          ))}
                          {owner.buildings.length > 4 && (
                            <span className="text-xs text-slate-400">
                              +{owner.buildings.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No buildings listed yet</p>
                    )}
                  </div>

                  <div className="pt-1">
                    {isJoined ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Already in Team
                      </button>
                    ) : isPending ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-medium text-amber-800"
                      >
                        <Clock className="h-3.5 w-3.5" /> Request Pending
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openRequestModal(owner)}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
                      >
                        <Send className="h-3.5 w-3.5" /> Request to Join as {ROLE_LABELS[viewerRole]}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Send Join Request Modal */}
      {selectedOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Request to Join {selectedOwner.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Role: <strong>{ROLE_LABELS[viewerRole]}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="space-y-4 p-5">
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}

              {selectedOwner.buildings.length > 0 && (
                <div className="space-y-1.5">
                  <label htmlFor="jr-building" className="block text-sm font-medium text-slate-700">
                    Preferred Building <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <select
                    id="jr-building"
                    value={buildingId}
                    onChange={(e) => setBuildingId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Any / Not applicable</option>
                    {selectedOwner.buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — {b.address}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="jr-msg" className="block text-sm font-medium text-slate-700">
                  Note to Owner <span className="text-xs font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="jr-msg"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    viewerRole === "RESIDENT"
                      ? "e.g. Hi, I moved into Unit 4B at Skyline Tower."
                      : "e.g. Hi, I am joining your property maintenance team."
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Send Join Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
