"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ClipboardList,
  DoorOpen,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";

export interface BuildingOrganizationOption {
  id: string;
  name: string;
}

export interface BuildingItem {
  id: string;
  name: string;
  address: string;
  totalFloors: number;
  organizationId: string | null;
  organizationName: string | null;
  unitsCount: number;
  openComplaintsCount: number;
}

interface InitialUnitDraft {
  key: string;
  unitNumber: string;
  floor: string;
}

interface ExistingBuildingUnit {
  id: string;
  unitNumber: string;
  floor: string;
  _count: { residents: number; complaints: number };
}

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200";

export default function BuildingManager({
  buildings,
  organizations,
}: {
  buildings: BuildingItem[];
  organizations: BuildingOrganizationOption[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BuildingItem | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [totalFloors, setTotalFloors] = useState("1");
  const [organizationId, setOrganizationId] = useState("");
  const [initialUnits, setInitialUnits] = useState<InitialUnitDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Inline unit management inside Edit Building modal
  const [existingUnits, setExistingUnits] = useState<ExistingBuildingUnit[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [unitError, setUnitError] = useState("");
  const [newUnitNumber, setNewUnitNumber] = useState("");
  const [newUnitFloor, setNewUnitFloor] = useState("1");
  const [addingUnit, setAddingUnit] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitNumber, setEditUnitNumber] = useState("");
  const [editUnitFloor, setEditUnitFloor] = useState("");
  const [busyUnitId, setBusyUnitId] = useState<string | null>(null);

  const totalUnits = buildings.reduce((sum, b) => sum + b.unitsCount, 0);
  const totalOpenComplaints = buildings.reduce((sum, b) => sum + b.openComplaintsCount, 0);

  function openCreate() {
    setEditing(null);
    setName("");
    setAddress("");
    setTotalFloors("1");
    setOrganizationId(organizations[0]?.id ?? "");
    setInitialUnits([]);
    setError("");
    setModalOpen(true);
  }

  function addInitialUnitRow() {
    setInitialUnits((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        unitNumber: "",
        floor: "1",
      },
    ]);
  }

  function updateInitialUnitRow(key: string, field: "unitNumber" | "floor", value: string) {
    setInitialUnits((prev) =>
      prev.map((u) => (u.key === key ? { ...u, [field]: value } : u)),
    );
  }

  function removeInitialUnitRow(key: string) {
    setInitialUnits((prev) => prev.filter((u) => u.key !== key));
  }

  async function loadBuildingUnits(buildingId: string) {
    setLoadingUnits(true);
    setUnitError("");
    try {
      const res = await fetch(`/api/buildings/${buildingId}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data?.building?.units)) {
        setExistingUnits(data.building.units);
      } else {
        setUnitError(data.error || "Failed to load units.");
      }
    } catch {
      setUnitError("Network error while loading units.");
    } finally {
      setLoadingUnits(false);
    }
  }

  function openEdit(b: BuildingItem) {
    setEditing(b);
    setName(b.name);
    setAddress(b.address);
    setTotalFloors(String(b.totalFloors));
    setOrganizationId(b.organizationId ?? "");
    setError("");
    setExistingUnits([]);
    setUnitError("");
    setNewUnitNumber("");
    setNewUnitFloor("1");
    setEditingUnitId(null);
    setModalOpen(true);
    void loadBuildingUnits(b.id);
  }

  async function handleAddUnitInEdit() {
    if (!editing) return;
    if (!newUnitNumber.trim() || !newUnitFloor.trim()) {
      setUnitError("Enter unit number and floor.");
      return;
    }
    setUnitError("");
    setAddingUnit(true);
    try {
      const res = await fetch(`/api/buildings/${editing.id}/units`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitNumber: newUnitNumber.trim(),
          floor: newUnitFloor.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnitError(data.error || "Failed to add unit.");
      } else {
        setNewUnitNumber("");
        await loadBuildingUnits(editing.id);
        router.refresh();
      }
    } catch {
      setUnitError("Network error while adding unit.");
    } finally {
      setAddingUnit(false);
    }
  }

  function startEditUnit(u: ExistingBuildingUnit) {
    setEditingUnitId(u.id);
    setEditUnitNumber(u.unitNumber);
    setEditUnitFloor(u.floor);
    setUnitError("");
  }

  async function handleSaveUnitInEdit(unitId: string) {
    if (!editing) return;
    if (!editUnitNumber.trim() || !editUnitFloor.trim()) {
      setUnitError("Unit number and floor are required.");
      return;
    }
    setUnitError("");
    setBusyUnitId(unitId);
    try {
      const res = await fetch(`/api/units/${unitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitNumber: editUnitNumber.trim(),
          floor: editUnitFloor.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnitError(data.error || "Failed to update unit.");
      } else {
        setEditingUnitId(null);
        await loadBuildingUnits(editing.id);
        router.refresh();
      }
    } catch {
      setUnitError("Network error while updating unit.");
    } finally {
      setBusyUnitId(null);
    }
  }

  async function handleDeleteUnitInEdit(u: ExistingBuildingUnit) {
    if (!editing) return;
    if (!window.confirm(`Delete Unit ${u.unitNumber}?`)) return;
    setUnitError("");
    setBusyUnitId(u.id);
    try {
      const res = await fetch(`/api/units/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setUnitError(data.error || "Failed to delete unit.");
      } else {
        await loadBuildingUnits(editing.id);
        router.refresh();
      }
    } catch {
      setUnitError("Network error while deleting unit.");
    } finally {
      setBusyUnitId(null);
    }
  }

  function closeModal() {
    if (loading) return;
    setModalOpen(false);
    setEditing(null);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const url = editing ? `/api/buildings/${editing.id}` : "/api/buildings";
      const method = editing ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        name,
        address,
        totalFloors: Number(totalFloors) || 1,
        organizationId: organizationId || null,
      };
      if (!editing && initialUnits.length > 0) {
        payload.units = initialUnits.map((u) => ({
          unitNumber: u.unitNumber.trim(),
          floor: u.floor.trim(),
        }));
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to save building");
        setLoading(false);
        return;
      }

      setLoading(false);
      setModalOpen(false);
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network error while saving building");
      setLoading(false);
    }
  }

  async function handleDelete(b: BuildingItem) {
    if (!window.confirm(`Delete building "${b.name}" and its units?`)) {
      return;
    }

    setDeletingId(b.id);
    try {
      const res = await fetch(`/api/buildings/${b.id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) {
        window.alert(data.error || "Failed to delete building");
        setDeletingId(null);
        return;
      }

      setDeletingId(null);
      router.refresh();
    } catch {
      window.alert("Network error while deleting building");
      setDeletingId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Buildings"
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Building
          </button>
        }
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Buildings" value={buildings.length} hint="Managed properties" icon={Building2} />
        <StatCard
          label="Total Units"
          value={totalUnits}
          hint="Across all buildings"
          icon={DoorOpen}
          tone="bg-violet-50 text-violet-600"
        />
        <StatCard
          label="Open Complaints"
          value={totalOpenComplaints}
          hint="Active maintenance tickets"
          icon={ClipboardList}
          tone="bg-amber-50 text-amber-600"
        />
      </section>

      <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Property Directory</h2>
          <span className="text-xs text-slate-500">{buildings.length} total</span>
        </div>

        {buildings.length === 0 ? (
          <EmptyState icon={Building2} title="No buildings yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Building</th>
                  <th className="px-4 py-2.5 font-medium">Organization</th>
                  <th className="px-4 py-2.5 font-medium">Address</th>
                  <th className="px-4 py-2.5 font-medium">Floors</th>
                  <th className="px-4 py-2.5 font-medium">Units</th>
                  <th className="px-4 py-2.5 font-medium">Open Complaints</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {buildings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <Link
                        href={`/dashboard/buildings/${b.id}`}
                        className="inline-flex items-center gap-2.5 text-blue-600 hover:underline"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <Building2 className="h-4 w-4" />
                        </span>
                        <span>{b.name}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {b.organizationName ? (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {b.organizationName}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{b.address}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                        <Layers className="h-3.5 w-3.5 text-slate-400" />
                        {b.totalFloors}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/buildings/${b.id}`}
                        className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700 hover:bg-violet-100"
                      >
                        {b.unitsCount} {b.unitsCount === 1 ? "unit" : "units"}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          b.openComplaintsCount > 0
                            ? "bg-amber-50 text-amber-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {b.openComplaintsCount} open
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          title="Edit building"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b)}
                          disabled={deletingId === b.id}
                          title="Delete building"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        >
                          {deletingId === b.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? "Edit Building" : "Add Building"}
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

              <div className="space-y-1.5">
                <label htmlFor="b-name" className="block text-sm font-medium text-slate-700">
                  Building Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="b-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Skyline Tower A"
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="b-address" className="block text-sm font-medium text-slate-700">
                  Address <span className="text-red-500">*</span>
                </label>
                <input
                  id="b-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Plot 45, Road 11, Banani"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="b-floors" className="block text-sm font-medium text-slate-700">
                    Total Floors <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="b-floors"
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={totalFloors}
                    onChange={(e) => setTotalFloors(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="b-org" className="block text-sm font-medium text-slate-700">
                    Organization
                  </label>
                  <select
                    id="b-org"
                    value={organizationId}
                    onChange={(e) => setOrganizationId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">No organization</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editing && (
                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        Initial Units <span className="text-xs font-normal text-slate-400">(Optional)</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Add flats now or manage them later.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addInitialUnitRow}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm hover:bg-blue-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Unit
                    </button>
                  </div>

                  {initialUnits.length > 0 && (
                    <div className="max-h-48 space-y-2 overflow-y-auto pr-1 pt-1">
                      {initialUnits.map((row, idx) => (
                        <div key={row.key} className="flex items-center gap-2">
                          <div className="flex-1">
                            <input
                              type="text"
                              required
                              aria-label={`Unit ${idx + 1} number`}
                              value={row.unitNumber}
                              onChange={(e) => updateInitialUnitRow(row.key, "unitNumber", e.target.value)}
                              placeholder="Unit No. (e.g. 1A, 101)"
                              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                            />
                          </div>
                          <div className="w-28">
                            <input
                              type="text"
                              required
                              aria-label={`Unit ${idx + 1} floor`}
                              value={row.floor}
                              onChange={(e) => updateInitialUnitRow(row.key, "floor", e.target.value)}
                              placeholder="Floor (e.g. 1)"
                              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeInitialUnitRow(row.key)}
                            title="Remove unit row"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editing && (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-800">
                      Units ({existingUnits.length})
                    </p>
                  </div>

                  {unitError && (
                    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                      {unitError}
                    </p>
                  )}

                  {/* Quick Add Unit Row */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newUnitNumber}
                      onChange={(e) => setNewUnitNumber(e.target.value)}
                      placeholder="Unit No. (e.g. 2B)"
                      aria-label="New unit number"
                      className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <input
                      type="text"
                      value={newUnitFloor}
                      onChange={(e) => setNewUnitFloor(e.target.value)}
                      placeholder="Floor"
                      aria-label="New unit floor"
                      className="h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      disabled={addingUnit}
                      onClick={handleAddUnitInEdit}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                      {addingUnit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      Add
                    </button>
                  </div>

                  {/* Existing Units List */}
                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                    {loadingUnits ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                        Loading units...
                      </div>
                    ) : existingUnits.length === 0 ? (
                      <p className="py-5 text-center text-xs text-slate-400">No units yet.</p>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {existingUnits.map((u) => {
                          const isEditingThis = editingUnitId === u.id;
                          const isBusy = busyUnitId === u.id;
                          const hasComplaints = u._count.complaints > 0;

                          return (
                            <li key={u.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                              {isEditingThis ? (
                                <>
                                  <div className="flex flex-1 items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={editUnitNumber}
                                      onChange={(e) => setEditUnitNumber(e.target.value)}
                                      aria-label="Edit unit number"
                                      className="h-8 flex-1 rounded border border-slate-300 px-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                                    />
                                    <input
                                      type="text"
                                      value={editUnitFloor}
                                      onChange={(e) => setEditUnitFloor(e.target.value)}
                                      aria-label="Edit unit floor"
                                      className="h-8 w-20 rounded border border-slate-300 px-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                                    />
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleSaveUnitInEdit(u.id)}
                                      title="Save unit"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                                    >
                                      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setEditingUnitId(null)}
                                      title="Cancel"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="min-w-0">
                                    <span className="font-medium text-slate-900">Unit {u.unitNumber}</span>
                                    <span className="ml-2 text-slate-400">Floor {u.floor}</span>
                                    {hasComplaints && (
                                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                                        {u._count.complaints} tickets
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => startEditUnit(u)}
                                      title="Edit unit"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy || hasComplaints}
                                      onClick={() => handleDeleteUnitInEdit(u)}
                                      title={hasComplaints ? "Cannot delete unit with tickets" : "Delete unit"}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                                    >
                                      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                    </button>
                                  </div>
                                </>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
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
                  {editing ? "Save Changes" : "Create Building"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
