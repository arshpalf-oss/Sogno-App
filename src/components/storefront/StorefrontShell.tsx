"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, MapPin, MessageCircle, Menu, X, Clock } from "lucide-react";
import { SognoLogo, VegMark } from "@/components/brand/SognoBrand";
import { useCart } from "@/components/providers/CartContext";
import { formatINR } from "@/lib/domain/money";
import { phoneToWhatsAppDigits } from "@/lib/domain/phone";

export interface PublicShellSettings {
  businessName: string;
  tagline: string;
  announcementText: string;
  storeAddress: string;
  supportPhone: string;
  supportWhatsApp: string;
  supportEmail: string;
  instagramUrl: string;
  logoUrl: string;
  gstin: string;
  legalName: string;
  fssaiNumber: string;
  businessHours: Array<{ day: number; label: string; isOpen: boolean; openTime: string; closeTime: string }>;
}

export function StorefrontShell({
  settings,
  openNotice,
  children,
}: {
  settings: PublicShellSettings;
  openNotice?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { itemCount, localSubtotalPaise, location, fulfillmentType } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const waDigits = phoneToWhatsAppDigits(settings.supportWhatsApp);
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    "Hi Sogno Moradabad! I have a question about eggless Tiramisu orders."
  )}`;

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/track", label: "Track Order" },
    { href: "/policies/about", label: "Our Story" },
  ];

  const showFloatingCart =
    itemCount > 0 && pathname !== "/cart" && pathname !== "/checkout";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#2A1A12]">
      {/* Announcement strip */}
      {settings.announcementText && (
        <div className="bg-[#2A1A12] text-[#FAF6F0] text-[11px] sm:text-xs font-medium tracking-wide px-4 py-2 text-center">
          <span className="inline-flex items-center gap-2 flex-wrap justify-center">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#B68B4C]" />
            <span>{settings.announcementText}</span>
          </span>
        </div>
      )}

      {/* Main sticky header */}
      <header className="sticky top-0 z-40 border-b border-[#E4D8C7]/90 bg-[#FAF6F0]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden flex h-10 w-10 items-center justify-center rounded-full border border-[#E4D8C7] bg-[#FFFDF9] text-[#2A1A12] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link href="/" className="shrink-0">
              <SognoLogo
                logoUrl={settings.logoUrl}
                businessName={settings.businessName}
              />
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors ${
                    active
                      ? "text-[#2A1A12] underline decoration-[#B68B4C] decoration-2 underline-offset-8"
                      : "text-[#5C4437] hover:text-[#2A1A12]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/menu#serviceability"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-[#E4D8C7] bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#4E3427] hover:border-[#B68B4C] transition-colors"
            >
              <MapPin className="h-3.5 w-3.5 text-[#805B22]" />
              <span>
                {fulfillmentType === "pickup"
                  ? "Self-Pickup · MDA"
                  : location?.serviceable
                  ? `${location.locality || location.pinCode} (${location.distanceKm} km)`
                  : "Moradabad · 15 km"}
              </span>
            </Link>

            <Link
              href="/cart"
              aria-label={`Cart with ${itemCount} items`}
              className="relative inline-flex h-10 items-center gap-2 rounded-full bg-[#3D2418] px-4 text-xs sm:text-sm font-semibold text-[#FAF6F0] hover:bg-[#2A1A12] transition-colors shadow-warm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {itemCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B68B4C] px-1.5 text-[11px] font-bold text-[#2A1A12]">
                  {itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Sub-strip confirming dietary promise & store hours */}
        <div className="border-t border-[#EFE5D7] bg-[#F2EAE0]/70 px-4 py-1.5">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 text-[11px] text-[#4E3427] overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0">
              <VegMark size={13} />
              <span>Eggless • Pure Vegetarian • Delivering in Moradabad</span>
            </span>
            {openNotice && (
              <span className="inline-flex items-center gap-1.5 text-[#664B3C] whitespace-nowrap shrink-0">
                <Clock className="h-3 w-3 text-[#805B22]" />
                <span>{openNotice}</span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4D8C7] bg-[#FFFDF9] px-4 py-4 space-y-2 shadow-warm-lg">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-xl px-4 py-3 text-sm font-semibold text-[#2A1A12] hover:bg-[#F2EAE0]"
              >
                {link.label}
              </Link>
            ))}
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#1F7A3E] bg-[#EBF5EE]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Support
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Sticky mobile bottom cart bar */}
      {showFloatingCart && (
        <div className="fixed bottom-4 left-4 right-4 z-30 md:hidden">
          <Link
            href="/cart"
            className="flex items-center justify-between rounded-2xl bg-[#2A1A12] px-5 py-3.5 text-[#FAF6F0] shadow-warm-lg border border-[#B68B4C]/40"
          >
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#DFC496] font-semibold">
                {itemCount} {itemCount === 1 ? "item" : "items"} in bag
              </p>
              <p className="text-base font-bold">{formatINR(localSubtotalPaise)}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B68B4C] px-4 py-2 text-xs font-bold text-[#2A1A12]">
              View Cart →
            </span>
          </Link>
        </div>
      )}

      {/* WhatsApp floating support button */}
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Sogno on WhatsApp"
        className={`fixed right-4 z-30 flex h-12 w-12 sm:h-13 sm:w-auto sm:px-4 items-center justify-center gap-2 rounded-full bg-[#1F7A3E] text-[#FFFDF9] shadow-warm-lg hover:bg-[#196332] transition-all ${
          showFloatingCart ? "bottom-24 md:bottom-6" : "bottom-5"
        }`}
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline text-xs font-semibold">WhatsApp Help</span>
      </a>

      {/* Footer */}
      <footer className="mt-16 border-t border-[#3D2418]/15 bg-[#2A1A12] text-[#EADFD1]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <SognoLogo light logoUrl={settings.logoUrl} businessName={settings.businessName} />
            <p className="text-sm text-[#D6C7B5] max-w-md leading-relaxed">
              {settings.tagline}. Freshly whisked eggless mascarpone desserts crafted in
              small batches in Moradabad.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B68B4C]/40 bg-[#FAF6F0]/5 px-3.5 py-1.5 text-xs font-semibold text-[#EADFD1]">
              <VegMark size={13} />
              <span>100% Eggless · Pure Vegetarian · Alcohol-Free</span>
            </div>
            <p className="text-xs text-[#BDA994]">{settings.storeAddress}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[#DFC496] mb-3">
              Explore & Policies
            </h3>
            <ul className="space-y-2 text-sm text-[#D6C7B5]">
              <li><Link href="/menu" className="hover:text-[#FAF6F0]">Full Menu</Link></li>
              <li><Link href="/track" className="hover:text-[#FAF6F0]">Track Order</Link></li>
              <li><Link href="/policies/about" className="hover:text-[#FAF6F0]">About & Contact</Link></li>
              <li><Link href="/policies/cancellation" className="hover:text-[#FAF6F0]">Cancellation & Refunds</Link></li>
              <li><Link href="/policies/allergens" className="hover:text-[#FAF6F0]">Allergens & Storage</Link></li>
              <li><Link href="/policies/privacy" className="hover:text-[#FAF6F0]">Privacy Policy</Link></li>
              <li><Link href="/policies/terms" className="hover:text-[#FAF6F0]">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div className="space-y-3 text-sm text-[#D6C7B5]">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-[#DFC496]">
              Support & Compliance
            </h3>
            <p>
              <a href={`tel:${settings.supportPhone}`} className="hover:text-[#FAF6F0]">
                {settings.supportPhone}
              </a>
            </p>
            {settings.supportEmail && (
              <p>
                <a href={`mailto:${settings.supportEmail}`} className="hover:text-[#FAF6F0]">
                  {settings.supportEmail}
                </a>
              </p>
            )}
            {settings.instagramUrl && (
              <p>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FAF6F0]"
                >
                  Instagram ↗
                </a>
              </p>
            )}
            <div className="pt-2 border-t border-[#FAF6F0]/10 text-[11px] text-[#B39E88] space-y-1">
              <p>{settings.legalName}</p>
              <p>GSTIN: {settings.gstin}</p>
              <p>FSSAI: {settings.fssaiNumber}</p>
            </div>
          </div>
        </div>
        <div className="border-t border-[#FAF6F0]/10 px-4 py-4 text-center text-[11px] text-[#A8927B]">
          © {new Date().getFullYear()} {settings.businessName} · Moradabad, Uttar Pradesh.{" "}
          <Link href="/admin" className="underline underline-offset-2 hover:text-[#DFC496]">
            Staff Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
