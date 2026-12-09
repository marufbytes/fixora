"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Compass, Loader2, MapPin, Search, Send } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import {
  PriorityBadge,
  StatusBadge,
  formatDate,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/components/ui/Badges";

export interface ExploreIssueItem {
  id: string;
  title: string;
  categoryName: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  buildingId: string;
  buildingName: string;
  buildingArea: string;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  isLinkedOwner: boolean;
  hasPendingRequest: boolean;
}

const PRIORITIES: readonly ComplaintPriority[] = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"];

export default function TechnicianIssueBoard({
  issues,
}: {
  issues: ExploreIssueItem[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [requestingOwnerId, setRequestingOwnerId] = useState<string | null>(null);
  const [sentOwnerIds, setSentOwnerIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues.filter((item) => {
      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.categoryName} ${item.buildingName} ${item.buildingArea} ${item.ownerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, search, priorityFilter]);

  async function handleRequestJoin(ownerId: string, buildingId: string) {
    setError("");
    setRequestingOwnerId(ownerId);
    try {
      const res = await fetch("/api/join-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId,
          buildingId,
          message: "Interested in assisting with open maintenance jobs.",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send request.");
        setRequestingOwnerId(null);
        return;
      }
      setSentOwnerIds((prev) => new Set(prev).add(ownerId));
      setRequestingOwnerId(null);
      router.refresh();
    } catch {
      setError("Network error while sending request.");
      setRequestingOwnerId(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Browse Issues" />

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issues, category, area, or owner..."
              aria-label="Search open issues"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Priority filter"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="ALL">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p.charAt(0) + p.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Compass} title="No open issues." description="" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Issue</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Priority</th>
                  <th className="px-4 py-2.5 font-medium">Building &amp; Area</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const isPending = item.hasPendingRequest || sentOwnerIds.has(item.ownerId);
                  const isBusy = requestingOwnerId === item.ownerId;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="max-w-[220px] px-4 py-3">
                        <p className="truncate font-medium text-slate-900">{item.title}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(item.createdAt)}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.categoryName}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <PriorityBadge priority={item.priority} />
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <p className="truncate font-medium text-slate-800">{item.buildingName}</p>
                        <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                          <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                          {item.buildingArea}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {item.ownerName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.isLinkedOwner ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> In Team
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                            <Clock className="h-3.5 w-3.5" /> Requested
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(requestingOwnerId)}
                            onClick={() => handleRequestJoin(item.ownerId, item.buildingId)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            Request to Join Owner
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
