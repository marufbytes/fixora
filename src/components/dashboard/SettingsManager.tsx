"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { formatDate } from "@/components/ui/Badges";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { PASSWORD_POLICY_MESSAGE, validatePassword } from "@/lib/validation";

export interface LinkedWorkspaceInfo {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  organizationName: string | null;
}

export interface UserProfileData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: string;
  workspaceLabel: string;
  unitSummary: string | null;
  linkedWorkspaces: LinkedWorkspaceInfo[];
}

type SettingsTab = "PROFILE" | "SECURITY";

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return (
    parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : parts[0].slice(0, 2)
  ).toUpperCase();
}

export default function SettingsManager({ profile }: { profile: UserProfileData }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTab>("PROFILE");

  // Profile inline edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Leave workspace state
  const [leavingOwnerId, setLeavingOwnerId] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState("");

  function handleCancelEdit() {
    setName(profile.name);
    setPhone(profile.phone ?? "");
    setProfileError("");
    setEditingProfile(false);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    if (!name.trim()) {
      setProfileError("Full name is required.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE_PROFILE",
          name,
          phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || "Failed to update profile.");
        setSavingProfile(false);
        return;
      }

      setProfileSuccess("Profile updated.");
      setEditingProfile(false);
      setSavingProfile(false);
      router.refresh();
    } catch {
      setProfileError("Network error while updating profile.");
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.error ?? PASSWORD_POLICY_MESSAGE);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CHANGE_PASSWORD",
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Failed to update password.");
        setSavingPassword(false);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password updated.");
      setSavingPassword(false);
    } catch {
      setPasswordError("Network error while updating password.");
      setSavingPassword(false);
    }
  }

  async function handleLeaveWorkspace(ws: LinkedWorkspaceInfo) {
    const confirmMsg =
      profile.role === "TECHNICIAN"
        ? `Leave ${ws.ownerName}'s team? You will be unlinked from their workspace.`
        : `Leave ${ws.ownerName}'s workspace? Your unit assignment will be cleared.`;

    if (!window.confirm(confirmMsg)) return;

    setLeaveError("");
    setLeavingOwnerId(ws.ownerId);

    try {
      const res = await fetch("/api/users/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: ws.ownerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLeaveError(data.error || "Failed to leave workspace.");
        setLeavingOwnerId(null);
        return;
      }

      setLeavingOwnerId(null);
      if (data.remainingWorkspaces === 0) {
        router.push("/dashboard");
      }
      router.refresh();
    } catch {
      setLeaveError("Network error while leaving workspace.");
      setLeavingOwnerId(null);
    }
  }

  const displayName = name.trim() || profile.name;
  const displayPhone = phone.trim() || profile.phone;

  return (
    <div className="mx-auto max-w-2xl py-2">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Blue Gradient Header Banner */}
        <div className="bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-6 py-7 text-white">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 text-xl font-semibold text-white ring-2 ring-white/30">
              {getInitials(displayName)}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight text-white">
                {displayName}
              </h1>
              <span className="mt-1.5 inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-blue-50 ring-1 ring-inset ring-white/25">
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
          </div>
        </div>

        {/* Clean Tab Switcher */}
        <div className="flex border-b border-slate-200 px-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab("PROFILE");
              setPasswordError("");
              setPasswordSuccess("");
            }}
            className={`relative mr-6 inline-flex items-center gap-2 py-3.5 text-sm font-medium transition-colors ${
              activeTab === "PROFILE"
                ? "text-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <User className="h-4 w-4" />
            Profile
            {activeTab === "PROFILE" && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("SECURITY");
              setEditingProfile(false);
              setProfileError("");
              setProfileSuccess("");
            }}
            className={`relative inline-flex items-center gap-2 py-3.5 text-sm font-medium transition-colors ${
              activeTab === "SECURITY"
                ? "text-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            Security
            {activeTab === "SECURITY" && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600" />
            )}
          </button>
        </div>

        {/* TAB 1: PROFILE */}
        {activeTab === "PROFILE" && (
          <form onSubmit={handleSaveProfile} className="px-6 py-5">
            {profileError && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {profileError}
              </p>
            )}
            {profileSuccess && (
              <p className="mb-4 flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {profileSuccess}
              </p>
            )}

            <dl className="divide-y divide-slate-100">
              {/* Full Name */}
              <div className="flex items-start gap-3.5 py-3.5 first:pt-1">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Full Name
                  </dt>
                  {editingProfile ? (
                    <dd className="mt-1.5">
                      <input
                        type="text"
                        required
                        aria-label="Full Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={inputClass}
                      />
                    </dd>
                  ) : (
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">
                      {displayName}
                    </dd>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start gap-3.5 py-3.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Email
                  </dt>
                  <dd className="mt-0.5 truncate text-sm font-medium text-slate-900">
                    {profile.email}
                  </dd>
                </div>
              </div>

              {/* Phone */}
              <div className="flex items-start gap-3.5 py-3.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Phone
                  </dt>
                  {editingProfile ? (
                    <dd className="mt-1.5">
                      <input
                        type="text"
                        aria-label="Phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880 1700-000000"
                        className={inputClass}
                      />
                    </dd>
                  ) : (
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">
                      {displayPhone || (
                        <span className="font-normal text-slate-400">Not added</span>
                      )}
                    </dd>
                  )}
                </div>
              </div>

              {/* Organization / Workspace */}
              <div className="flex items-start gap-3.5 py-3.5">
                <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    {profile.role === "OWNER" ? "Organization" : "Workspace"}
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {profile.workspaceLabel}
                  </dd>
                </div>
              </div>

              {/* Building & Unit (Residents only) */}
              {profile.role === "RESIDENT" && (
                <div className="flex items-start gap-3.5 py-3.5">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Building &amp; Unit
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">
                      {profile.unitSummary ?? (
                        <span className="font-normal text-slate-400">Not assigned</span>
                      )}
                    </dd>
                  </div>
                </div>
              )}

              {/* Joined Date */}
              <div className="flex items-start gap-3.5 py-3.5 last:pb-1">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Joined
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatDate(profile.createdAt)}
                  </dd>
                </div>
              </div>
            </dl>

            {/* Bottom Action Bar */}
            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              {editingProfile ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={savingProfile}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setProfileSuccess("");
                    setProfileError("");
                    setEditingProfile(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Profile
                </button>
              )}
            </div>
          </form>
        )}

        {/* TAB 2: SECURITY */}
        {activeTab === "SECURITY" && (
          <div className="px-6 py-5">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
                <p className="mt-0.5 text-xs text-slate-500">{PASSWORD_POLICY_MESSAGE}</p>
              </div>

              {passwordError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {passwordError}
                </p>
              )}
              {passwordSuccess && (
                <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  {passwordSuccess}
                </p>
              )}

              <div className="space-y-1.5">
                <label htmlFor="pw-current" className="block text-xs font-medium text-slate-700">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showCurrentPw ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label={showCurrentPw ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="pw-new" className="block text-xs font-medium text-slate-700">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="pw-new"
                      type={showNewPw ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="6+ chars, 1 uppercase"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pw-confirm" className="block text-xs font-medium text-slate-700">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="pw-confirm"
                      type={showConfirmPw ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>

            {/* Minimal Leave Workspace Row (Non-Owners linked to a workspace) */}
            {profile.role !== "OWNER" && profile.linkedWorkspaces.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Workspace Access
                </h3>

                {leaveError && (
                  <p
                    role="alert"
                    className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {leaveError}
                  </p>
                )}

                <ul className="mt-2 divide-y divide-slate-100">
                  {profile.linkedWorkspaces.map((ws) => {
                    const busy = leavingOwnerId === ws.ownerId;
                    return (
                      <li
                        key={ws.ownerId}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {ws.organizationName ?? ws.ownerName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            Owner: {ws.ownerName} ({ws.ownerEmail})
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={Boolean(leavingOwnerId)}
                          onClick={() => handleLeaveWorkspace(ws)}
                          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <LogOut className="h-3.5 w-3.5" />
                          )}
                          Leave Workspace
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
