"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, ClipboardList, Eye, Plus, Search } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import {
  PriorityBadge,
  StatusBadge,
  STATUS_LABELS,
  STATUS_ORDER,
  formatDate,
  formatTicketId,
  type ComplaintPriority,
  type ComplaintStatus,
} from "@/components/ui/Badges";
import type { Role } from "@/lib/roles";

export interface ComplaintListItem {
  id: string;
  title: string;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt: string;
  buildingName: string;
  unitNumber: string;
  categoryId: string | null;
  categoryName: string;
  technicianName: string | null;
  isDuplicate: boolean;
  commentsCount: number;
}

export interface BuildingIssueItem {
  id: string;
  title: string;
  categoryId: string | null;
  categoryName: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  createdAt: string;
  isMine: boolean;
}

export interface CategoryFilterOption {
  id: string;
  name: string;
}

const ROLE_TITLES: Record<Role, string> = {
  RESIDENT: "Complaints",
  TECHNICIAN: "Assigned Tasks",
  MANAGER: "Maintenance Queue",
  OWNER: "Maintenance Queue",
};

const PRIORITIES: readonly ComplaintPriority[] = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"];

export default function ComplaintList({
  complaints,
  buildingIssues = [],
  residentBuildingName = null,
  categories,
  role,
  canCreate,
}: {
  complaints: ComplaintListItem[];
  buildingIssues?: BuildingIssueItem[];
  residentBuildingName?: string | null;
  categories: CategoryFilterOption[];
  role: Role;
  canCreate: boolean;
}) {
  const isResident = role === "RESIDENT";
  const [residentTab, setResidentTab] = useState<"MINE" | "BUILDING">("MINE");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && c.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.description} ${c.buildingName} ${c.unitNumber} ${c.categoryName} ${formatTicketId(c.id)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, search, statusFilter, priorityFilter, categoryFilter]);

  const filteredBuildingIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buildingIssues.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [buildingIssues, search, statusFilter, priorityFilter, categoryFilter]);

  return (
    <>
      <PageHeader
        title={ROLE_TITLES[role]}
        action={
          canCreate ? (
            <Link
              href="/dashboard/complaints/new"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> New Complaint
            </Link>
          ) : undefined
        }
      />

      {/* Resident View Switcher: My Complaints | Building Issues */}
      {isResident && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setResidentTab("MINE")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                residentTab === "MINE"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              My Complaints
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px]">
                {complaints.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setResidentTab("BUILDING")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                residentTab === "BUILDING"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Building Issues
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  residentTab === "BUILDING"
                    ? "bg-white/15 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {buildingIssues.length}
              </span>
            </button>
          </div>

          {residentTab === "BUILDING" && residentBuildingName && (
            <span className="text-xs font-medium text-slate-500">
              {residentBuildingName} (Read-only)
            </span>
          )}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 p-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets..."
              aria-label="Search tickets"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Status filter"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="ALL">All statuses</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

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

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Category filter"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="ALL">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Building Issues Read-Only Table (Resident Tab 2) */}
        {isResident && residentTab === "BUILDING" ? (
          !residentBuildingName ? (
            <EmptyState icon={Building2} title="No building assigned." description="" />
          ) : filteredBuildingIssues.length === 0 ? (
            <EmptyState icon={Building2} title="No building issues." description="" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Title</th>
                    <th className="px-4 py-2.5 font-medium">Category</th>
                    <th className="px-4 py-2.5 font-medium">Priority</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 text-right font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBuildingIssues.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="max-w-[280px] px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-slate-900">{item.title}</span>
                          {item.isMine && (
                            <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              Mine
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.categoryName}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <PriorityBadge priority={item.priority} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        {formatDate(item.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.isMine ? (
                          <Link
                            href={`/dashboard/complaints/${item.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">Read-only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filtered.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No tickets found." description="" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Ticket</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Building &amp; Unit</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Priority</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Technician</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                      <Link href={`/dashboard/complaints/${c.id}`} className="font-semibold text-blue-600 hover:underline">
                        {formatTicketId(c.id)}
                      </Link>
                    </td>
                    <td className="max-w-[240px] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/complaints/${c.id}`}
                          className="truncate font-medium text-slate-900 hover:text-blue-600"
                        >
                          {c.title}
                        </Link>
                        {c.isDuplicate && (
                          <span
                            title="Potential duplicate"
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20"
                          >
                            <AlertTriangle className="h-3 w-3" /> Duplicate
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {c.buildingName} <span className="text-slate-400">· Unit {c.unitNumber}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {c.categoryName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {c.technicianName ?? <span className="text-xs text-slate-400">Unassigned</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        href={`/dashboard/complaints/${c.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
