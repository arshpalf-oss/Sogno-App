"use client";

import * as React from "react";
import { Badge } from "@/components/ui/primitives";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/domain/state-machine";
import type { OrderStatus, PaymentStatus } from "@/lib/domain/types";

export function SognoLogo({
  compact = false,
  light = false,
  logoUrl,
  businessName = "Sogno",
}: {
  compact?: boolean;
  light?: boolean;
  logoUrl?: string;
  businessName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={businessName}
          className="h-9 w-9 rounded-full object-cover border border-[#B68B4C]/40"
        />
      ) : (
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full border ${
            light
              ? "bg-[#FAF6F0]/10 border-[#B68B4C]/60 text-[#FAF6F0]"
              : "bg-[#3D2418] border-[#B68B4C]/70 text-[#FAF6F0]"
          }`}
          aria-hidden="true"
        >
          <span className="font-display italic text-xl leading-none pr-0.5">S</span>
        </span>
      )}
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-2xl font-semibold tracking-wide ${
            light ? "text-[#FAF6F0]" : "text-[#2A1A12]"
          }`}
        >
          {businessName}
        </span>
        {!compact && (
          <span
            className={`text-[9px] uppercase tracking-[0.2em] font-semibold mt-0.5 ${
              light ? "text-[#DFC496]" : "text-[#805B22]"
            }`}
          >
            Moradabad · Eggless
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * Standard Indian Pure-Vegetarian symbol (green square border + solid green circle).
 */
export function VegMark({ size = 14, label = "Pure Vegetarian" }: { size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="14"
        height="14"
        rx="2"
        fill="#FFFDF9"
        stroke="#1F7A3E"
        strokeWidth="1.6"
      />
      <circle cx="8" cy="8" r="3.8" fill="#1F7A3E" />
    </svg>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const variantMap: Record<OrderStatus, "neutral" | "gold" | "success" | "warning" | "danger" | "espresso"> = {
    draft: "neutral",
    awaiting_payment: "warning",
    payment_review: "gold",
    confirmed: "success",
    preparing: "espresso",
    ready_for_pickup: "success",
    out_for_delivery: "gold",
    delivered: "success",
    picked_up: "success",
    cancelled: "danger",
    expired: "danger",
    failed_delivery: "danger",
  };
  return <Badge variant={variantMap[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const variantMap: Record<PaymentStatus, "neutral" | "gold" | "success" | "warning" | "danger"> = {
    pending_payment: "warning",
    proof_submitted: "gold",
    under_review: "gold",
    verified: "success",
    rejected: "danger",
    expired: "danger",
    cash_due: "warning",
    cash_collected: "success",
    refunded: "neutral",
    partially_refunded: "warning",
  };
  return <Badge variant={variantMap[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}

export function CountdownTimer({
  expiresAtIso,
  serverNowIso,
  onExpire,
}: {
  expiresAtIso: string;
  serverNowIso?: string;
  onExpire?: () => void;
}) {
  const offsetRef = React.useRef<number>(
    serverNowIso ? new Date(serverNowIso).getTime() - Date.now() : 0
  );
  const [remainingSec, setRemainingSec] = React.useState<number>(() => {
    const nowAdjusted = Date.now() + offsetRef.current;
    return Math.max(0, Math.floor((new Date(expiresAtIso).getTime() - nowAdjusted) / 1000));
  });
  const firedRef = React.useRef(false);

  React.useEffect(() => {
    if (serverNowIso) {
      offsetRef.current = new Date(serverNowIso).getTime() - Date.now();
    }
    const tick = () => {
      const nowAdjusted = Date.now() + offsetRef.current;
      const secs = Math.max(
        0,
        Math.floor((new Date(expiresAtIso).getTime() - nowAdjusted) / 1000)
      );
      setRemainingSec(secs);
      if (secs === 0 && !firedRef.current) {
        firedRef.current = true;
        onExpire?.();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAtIso, serverNowIso, onExpire]);

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const urgent = remainingSec <= 300;

  if (remainingSec === 0) {
    return (
      <span className="font-mono text-sm font-semibold text-[#A63D2F]">
        Deadline elapsed
      </span>
    );
  }

  return (
    <span
      className={`font-mono text-lg font-semibold tabular-nums ${
        urgent ? "text-[#A63D2F]" : "text-[#3D2418]"
      }`}
    >
      {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
    </span>
  );
}
