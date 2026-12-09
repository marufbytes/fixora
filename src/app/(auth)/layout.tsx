import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    text: "AI triage sets priority and trade category automatically.",
  },
  {
    icon: CheckCircle2,
    text: "Track every repair from submission to resident sign-off.",
  },
  {
    icon: ShieldCheck,
    text: "Isolated workspaces for owners, managers, and technicians.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      {/* Left Brand Panel (Desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] p-12 text-white lg:flex">
        {/* Subtle Grid & Soft Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl"
        />

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <Image
            src="/logo.jpg"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 rounded-lg object-cover ring-2 ring-white/25"
          />
          <span className="text-xl font-semibold tracking-tight text-white">Fixora</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-8">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Property maintenance, simplified.
          </h1>

          <ul className="space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-blue-100">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-blue-200/80">
          Fixora Maintenance Operations
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col items-center justify-center bg-white px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Image
              src="/logo.jpg"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="text-lg font-semibold tracking-tight text-slate-900">Fixora</span>
          </Link>

          {children}
        </div>
      </main>
    </div>
  );
}
