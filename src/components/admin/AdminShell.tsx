"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  BadgeIndianRupee,
  UtensilsCrossed,
  Boxes,
  Tag,
  Users,
  BarChart3,
  MessageSquare,
  ShieldCheck,
  UserCog,
  Settings,
  CreditCard,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { SognoLogo } from "@/components/brand/SognoBrand";
import { Badge } from "@/components/ui/primitives";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import type { AdminRole } from "@/lib/domain/types";

export interface AdminUserInfo {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: string[];
}

export const AdminAuthContext = React.createContext<{
  user: AdminUserInfo | null;
  hasPerm: (perm: string) => boolean;
}>({ user: null, hasPerm: () => false });

export function useAdminAuth() {
  return React.useContext(AdminAuthContext);
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard:view" },
  { href: "/admin/payments", label: "Payment Queue", icon: BadgeIndianRupee, perm: "payments:view" },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, perm: "orders:view" },
  { href: "/admin/menu", label: "Menu & Products", icon: UtensilsCrossed, perm: "menu:view" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, perm: "inventory:manage" },
  { href: "/admin/coupons", label: "Coupons", icon: Tag, perm: "coupons:manage" },
  { href: "/admin/customers", label: "Customers", icon: Users, perm: "customers:view" },
  { href: "/admin/reports", label: "Reports & CSV", icon: BarChart3, perm: "reports:view" },
  { href: "/admin/whatsapp", label: "WhatsApp Logs", icon: MessageSquare, perm: "whatsapp:view" },
  { href: "/admin/audit", label: "Audit Log", icon: ShieldCheck, perm: "audit:view" },
  { href: "/admin/staff", label: "Staff & Roles", icon: UserCog, perm: "staff:manage" },
  { href: "/admin/settings/payments", label: "Payment Settings", icon: CreditCard, perm: "settings:payments" },
  { href: "/admin/settings", label: "Store Settings", icon: Settings, perm: "settings:view" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = React.useState<AdminUserInfo | null>(null);
  const [checking, setChecking] = React.useState(true);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const isBareRoute =
    pathname === "/admin/login" || pathname.endsWith("/print");

  React.useEffect(() => {
    if (isBareRoute) {
      setChecking(false);
      return;
    }
    fetch("/api/admin/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/admin/login");
          return;
        }
        const data = await res.json();
        setUser(data.user);
      })
      .catch(() => router.replace("/admin/login"))
      .finally(() => setChecking(false));
  }, [isBareRoute, router, pathname]);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setUser(null);
    router.replace("/admin/login");
  }

  if (isBareRoute) {
    return <>{children}</>;
  }

  if (checking || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF6F0] text-sm text-[#725A4E]">
        Verifying staff session...
      </div>
    );
  }

  const hasPerm = (p: string) => user.permissions.includes(p);
  const visibleNav = NAV_ITEMS.filter((item) => hasPerm(item.perm));

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#2A1A12] text-[#EADFD1]">
      <div className="px-5 py-5 border-b border-[#FAF6F0]/10">
        <Link href="/admin" onClick={() => setDrawerOpen(false)}>
          <SognoLogo light compact />
        </Link>
        <p className="text-[10px] uppercase tracking-[0.2em] text-[#DFC496] mt-2 font-semibold">
          Operations Console
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#B68B4C] text-[#2A1A12] font-semibold"
                  : "text-[#D9CBB8] hover:bg-[#FAF6F0]/10 hover:text-[#FAF6F0]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#FAF6F0]/10 p-4 space-y-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#FAF6F0] truncate">{user.name}</p>
          <Badge variant="gold">{ROLE_LABELS[user.role]}</Badge>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF6F0]/10 py-2 text-xs font-semibold text-[#FAF6F0] hover:bg-[#FAF6F0]/20"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Store
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A63D2F]/80 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#A63D2F] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminAuthContext.Provider value={{ user, hasPerm }}>
      <div className="min-h-screen flex bg-[#F7F1E8] text-[#2A1A12]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div className="fixed inset-0 bg-[#2A1A12]/60" onClick={() => setDrawerOpen(false)} />
            <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-warm-lg">
              {sidebarContent}
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Mobile topbar */}
          <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#E4D8C7] bg-[#FFFDF9] px-4 h-14">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4D8C7] cursor-pointer"
              aria-label="Toggle admin navigation"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <SognoLogo compact />
            <Badge variant="gold">{ROLE_LABELS[user.role]}</Badge>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </AdminAuthContext.Provider>
  );
}
