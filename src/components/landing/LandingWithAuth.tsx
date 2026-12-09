"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardList,
  Home,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import AuthModal, { type AuthModalMode } from "@/components/auth/AuthModal";

const STEPS: { step: string; title: string; text: string }[] = [
  {
    step: "01",
    title: "Report Issue",
    text: "Residents submit a photo and note in English or Bangla in seconds.",
  },
  {
    step: "02",
    title: "AI Routes & Assigns",
    text: "Fixora AI detects category, priority, duplicates, and checklist steps.",
  },
  {
    step: "03",
    title: "Verified Fix",
    text: "Technicians upload completion proof and residents confirm resolution.",
  },
];

const ROLES: { title: string; benefit: string; icon: LucideIcon }[] = [
  {
    title: "Owner",
    benefit: "Control multiple buildings, teams, and monthly AI reports in one isolated workspace.",
    icon: Building2,
  },
  {
    title: "Manager",
    benefit: "Triage incoming complaints, dispatch technicians, and track resolution speed.",
    icon: UserCheck,
  },
  {
    title: "Technician",
    benefit: "Work across multiple owners, follow AI checklists, and upload completion photos.",
    icon: Wrench,
  },
  {
    title: "Resident",
    benefit: "Submit issues in seconds, view building alerts, and confirm every finished repair.",
    icon: Home,
  },
];

const HIGHLIGHTS: { label: string; text: string; icon: LucideIcon }[] = [
  { label: "AI Triage", text: "Auto-priority, trade routing, and duplicate checks.", icon: Sparkles },
  { label: "Multi-Building Isolation", text: "Strict tenant separation for every owner.", icon: ShieldCheck },
  { label: "Photo Proof", text: "Before and after photos on every ticket.", icon: Camera },
  { label: "Instant Reports", text: "Monthly analytics and one-click AI summaries.", icon: BarChart3 },
];

export default function LandingWithAuth({
  initialAuthMode = null,
  routeMode = false,
}: {
  initialAuthMode?: AuthModalMode | null;
  routeMode?: boolean;
}) {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthModalMode | null>(initialAuthMode);

  function openAuth(mode: AuthModalMode) {
    setAuthMode(mode);
  }

  function handleModeChange(nextMode: AuthModalMode) {
    setAuthMode(nextMode);
    if (routeMode) {
      window.history.replaceState(null, "", nextMode === "login" ? "/login" : "/register");
    }
  }

  function handleClose() {
    setAuthMode(null);
    if (routeMode) {
      router.push("/");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.jpg"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="text-lg font-semibold tracking-tight text-slate-900">Fixora</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#roles" className="hover:text-slate-900">
              Roles
            </a>
            <a href="#highlights" className="hover:text-slate-900">
              Highlights
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => openAuth("register")}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
            <div className="space-y-6 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB] ring-1 ring-inset ring-blue-600/15">
                <Sparkles className="h-3.5 w-3.5" />
                AI Maintenance Platform
              </span>

              <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                Faster repairs for every building.
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-slate-600">
                Fixora brings residents, technicians, managers, and owners into one clean workspace
                with automated AI triage and verified resolution tracking.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openAuth("register")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("login")}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Sign in
                </button>
              </div>
            </div>

            {/* Live Ticket & AI Triage Preview Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#2563EB]">FX-8492</span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                      In Progress
                    </span>
                  </div>
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
                    High Priority
                  </span>
                </div>

                <div className="mt-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Kitchen sink pipe leaking under counter
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Skyline Tower · Unit 4B · Assigned to Rahim K.
                  </p>
                </div>

                {/* Dot-and-Line Progress Preview */}
                <div className="relative mt-5 py-1">
                  <div className="absolute left-[10%] right-[10%] top-[11px] h-0.5 rounded-full bg-slate-200">
                    <div className="h-full w-1/2 rounded-full bg-[#2563EB]" />
                  </div>
                  <ol className="relative grid grid-cols-5 text-center">
                    {["Pending", "Assigned", "In Progress", "Completed", "Confirmed"].map(
                      (label, idx) => {
                        const done = idx <= 2;
                        const active = idx === 2;
                        return (
                          <li key={label} className="flex flex-col items-center">
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white">
                              <span
                                className={`block rounded-full ${
                                  active
                                    ? "h-3 w-3 bg-[#2563EB] ring-4 ring-blue-100"
                                    : done
                                      ? "h-2.5 w-2.5 bg-[#2563EB]"
                                      : "h-2.5 w-2.5 border-2 border-slate-300 bg-slate-100"
                                }`}
                              />
                            </span>
                            <span
                              className={`mt-1.5 text-[10px] ${
                                active
                                  ? "font-semibold text-[#2563EB]"
                                  : done
                                    ? "font-medium text-slate-700"
                                    : "text-slate-400"
                              }`}
                            >
                              {label}
                            </span>
                          </li>
                        );
                      },
                    )}
                  </ol>
                </div>

                {/* Minimal AI Triage Preview */}
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                      AI Triage
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                        Plumbing
                      </span>
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                        No Duplicate
                      </span>
                    </div>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Shut off local water valve.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Inspect trap joint and supply seal.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      Replace washer and pressure-test flow.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              From report to verified repair in three steps.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 font-mono text-xs font-semibold text-[#2563EB]">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Built For Every Role */}
        <section id="roles" className="border-y border-slate-200/80 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Built For Every Role
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                One workspace, tailored to each role.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ROLES.map(({ title, benefit, icon: Icon }) => (
                <div
                  key={title}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 transition-colors hover:border-blue-200 hover:bg-white"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{benefit}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Key Highlights */}
        <section id="highlights" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map(({ label, text, icon: Icon }) => (
              <div
                key={label}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#2563EB]" />
            <span className="font-semibold text-slate-800">Fixora</span>
            <span>Smart Maintenance Operations</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="font-medium text-slate-600 hover:text-slate-900"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => openAuth("register")}
              className="font-medium text-[#2563EB] hover:text-blue-700"
            >
              Register
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authMode !== null}
        mode={authMode ?? "login"}
        onModeChange={handleModeChange}
        onClose={handleClose}
      />
    </div>
  );
}
