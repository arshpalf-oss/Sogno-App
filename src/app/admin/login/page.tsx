"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowLeft } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { SognoLogo } from "@/components/brand/SognoBrand";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6F0] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center flex flex-col items-center gap-3">
          <SognoLogo />
          <p className="text-xs uppercase tracking-[0.22em] font-bold text-[#805B22]">
            Staff & Admin Portal
          </p>
        </div>

        <Card className="p-6 sm:p-8 space-y-5">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="admin-email">Staff Email</Label>
              <Input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@sogno.in"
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
