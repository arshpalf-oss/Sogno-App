"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowLeft, ShieldCheck } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { SognoLogo } from "@/components/brand/SognoBrand";

export default function AdminLoginPage() {
  const router = useRouter();
  const [checking, setChecking] = React.useState(true);
  const [needsSetup, setNeedsSetup] = React.useState(false);
  const [requiresSetupCode, setRequiresSetupCode] = React.useState(false);
  const [isDemoMode, setIsDemoMode] = React.useState(false);
  const [setupStatusError, setSetupStatusError] = React.useState<string | null>(null);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [setupCode, setSetupCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/auth/setup", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) {
          if (d?.error) setSetupStatusError(String(d.error));
          return;
        }
        if (d) {
          setNeedsSetup(Boolean(d.needsSetup));
          setRequiresSetupCode(Boolean(d.requiresSetupCode));
          setIsDemoMode(Boolean(d.isDemoMode));
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        return;
      }
      router.replace("/admin");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, setupCode: setupCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Setup failed.");
        return;
      }
      router.replace("/admin");
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6F0] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center gap-3">
          <SognoLogo />
          <p className="text-xs uppercase tracking-[0.22em] font-bold text-[#805B22]">
            {needsSetup ? "First-Time Store Owner Setup" : "Staff & Admin Portal"}
          </p>
        </div>

        <Card className="p-6 sm:p-8 space-y-5">
          {checking ? (
            <p className="text-xs text-center text-[#725A4E] py-6">Checking store setup...</p>
          ) : needsSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="rounded-xl bg-[#FAF2E1] border border-[#E6D0A7] p-3 text-xs text-[#5C4437] leading-relaxed">
                <strong className="text-[#805B22]">Welcome!</strong> No owner account exists yet.
                Create your own email and password below — this setup screen permanently locks
                afterward.
              </div>
              <div>
                <Label htmlFor="owner-name">Your Name</Label>
                <Input
                  id="owner-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arsh"
                />
              </div>
              <div>
                <Label htmlFor="owner-email">Your Email (Admin Login)</Label>
                <Input
                  id="owner-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                />
              </div>
              <div>
                <Label htmlFor="owner-password">Create Password</Label>
                <Input
                  id="owner-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 10 chars, A–Z, a–z, 0–9"
                />
              </div>
              <div>
                <Label htmlFor="owner-confirm">Confirm Password</Label>
                <Input
                  id="owner-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </div>
              {requiresSetupCode && (
                <div>
                  <Label htmlFor="setup-code">Admin Setup Code</Label>
                  <Input
                    id="setup-code"
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                    placeholder="Value of ADMIN_SETUP_CODE"
                  />
                </div>
              )}

              {error && (
                <p className="rounded-xl bg-[#FCECE9] px-3.5 py-2.5 text-xs font-semibold text-[#A63D2F]">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                <ShieldCheck className="h-4 w-4" />
                {loading ? "Creating Account..." : "Create Owner Account & Sign In"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {setupStatusError && (
                <div className="rounded-xl bg-[#FCECE9] border border-[#EBC0B8] p-3 text-xs text-[#A63D2F] leading-relaxed">
                  {setupStatusError}
                </div>
              )}
              {isDemoMode && (
                <div className="rounded-xl bg-[#FAF2E1] border border-[#E6D0A7] p-3 text-xs text-[#5C4437]">
                  <p className="font-bold text-[#805B22]">Demo Preview Mode</p>
                  <p className="font-mono text-[11px] mt-1">
                    owner@sogno.in / SognoOwner!2026
                  </p>
                </div>
              )}
              <div>
                <Label htmlFor="admin-email">Staff Email</Label>
                <Input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourdomain.com"
                />
              </div>
              <div>
                <Label htmlFor="admin-password">Password</Label>
                <Input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-[#FCECE9] px-3.5 py-2.5 text-xs font-semibold text-[#A63D2F]">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                <Lock className="h-4 w-4" />
                {loading ? "Signing in..." : "Sign In Securely"}
              </Button>
            </form>
          )}

          <p className="text-[11px] text-[#725A4E] text-center leading-relaxed">
            Protected with HttpOnly signed cookies, scrypt password hashing, and role-based
            permissions. Two-factor authentication (TOTP) fields are pre-wired for Phase 2.
          </p>
        </Card>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#805B22] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
