"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, User, X } from "lucide-react";
import { PASSWORD_POLICY_MESSAGE, validatePassword } from "@/lib/validation";

export type AuthModalMode = "login" | "register";

const ROLE_OPTIONS = [
  { value: "RESIDENT", label: "Resident" },
  { value: "TECHNICIAN", label: "Technician" },
  { value: "MANAGER", label: "Manager" },
  { value: "OWNER", label: "Owner" },
] as const;

const inputClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100";

export default function AuthModal({
  open,
  mode,
  onModeChange,
  onClose,
}: {
  open: boolean;
  mode: AuthModalMode;
  onModeChange: (nextMode: AuthModalMode) => void;
  onClose: () => void;
}) {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<string>("RESIDENT");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [notice, setNotice] = useState("");

  // Close on Escape key & lock background scroll while modal is visible
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, loading, onClose]);

  if (!open) return null;

  function switchMode(nextMode: AuthModalMode) {
    if (loading) return;
    setError("");
    setPasswordError("");
    setNotice("");
    setShowPassword(false);
    onModeChange(nextMode);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Invalid email or password.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPasswordError("");
    setNotice("");

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.error ?? PASSWORD_POLICY_MESSAGE);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });

      const data = await res.json();
      setLoading(false);

      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      setPassword("");
      setShowPassword(false);
      setNotice("Account created. Sign in to continue.");
      onModeChange("login");
    } catch {
      setError("Network error while creating account.");
      setLoading(false);
    }
  }

  const isLogin = mode === "login";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => !loading && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10"
      >
        {/* Colored Brand Header Band */}
        <div className="bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white/15 ring-1 ring-white/25">
              <Image
                src="/logo.jpg"
                alt="Fixora"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-cover"
              />
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="Close"
              className="rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 id="auth-modal-title" className="mt-4 text-xl font-semibold tracking-tight text-white">
            {isLogin ? "Sign in to Fixora" : "Create your account"}
          </h2>
          <p className="mt-0.5 text-xs text-blue-100">
            {isLogin ? "Access your maintenance workspace." : "Start managing maintenance in seconds."}
          </p>
        </div>

        {/* Clean White Form Body */}
        <form onSubmit={isLogin ? handleLogin : handleRegister} className="space-y-4 p-6">
          {notice && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {notice}
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          {!isLogin && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                Password
              </label>
              {isLogin && (
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#2563EB] hover:text-blue-700"
                >
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={isLogin ? undefined : 6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "Enter your password" : "Min. 6 chars, 1 uppercase"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError("");
                }}
                className={`${inputClass} pr-10 ${
                  passwordError ? "border-red-400 focus:border-red-500 focus:ring-red-100" : ""
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {!isLogin &&
              (passwordError ? (
                <p role="alert" className="text-[11px] font-medium text-red-600">
                  {passwordError}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500">
                  At least 6 characters with 1 uppercase letter.
                </p>
              ))}
          </div>

          {!isLogin && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Role</span>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Account role">
                {ROLE_OPTIONS.map((opt) => {
                  const selected = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRole(opt.value)}
                      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isLogin
              ? loading
                ? "Signing in..."
                : "Sign in"
              : loading
                ? "Creating account..."
                : "Create account"}
          </button>

          <p className="pt-1 text-center text-xs text-slate-600">
            {isLogin ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-semibold text-[#2563EB] hover:text-blue-700"
                >
                  Register
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-semibold text-[#2563EB] hover:text-blue-700"
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
