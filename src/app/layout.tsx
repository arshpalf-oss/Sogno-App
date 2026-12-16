import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { CartProvider } from "@/components/providers/CartContext";
import { PwaRegister } from "@/components/providers/PwaRegister";

export const metadata: Metadata = {
  title: {
    default: "Sogno — Eggless Artisan Tiramisu | Moradabad",
    template: "%s | Sogno Moradabad",
  },
  description:
    "Handcrafted 100% eggless, pure-vegetarian Italian Tiramisu & desserts made fresh daily in MDA Moradabad. Home delivery within 15 km & self-pickup.",
  manifest: "/manifest.json",
  applicationName: "Sogno",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Sogno",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#3D2418",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF6F0] text-[#2A1A12] antialiased overflow-x-hidden">
        <ToastProvider>
          <CartProvider>
            {children}
            <PwaRegister />
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
