import type { AdminRole } from "../domain/types";

export type Permission =
  | "dashboard:view"
  | "orders:view"
  | "orders:update_status"
  | "orders:assign_delivery"
  | "orders:cancel_override"
  | "orders:refund"
  | "orders:add_note"
  | "payments:view"
  | "payments:view_proof"
  | "payments:verify"
  | "payments:reject"
  | "payments:mark_cod_collected"
  | "menu:view"
  | "menu:manage"
  | "inventory:manage"
  | "coupons:manage"
  | "settings:view"
  | "settings:manage"
  | "settings:payments"
  | "reports:view"
  | "reports:export_csv"
  | "customers:view"
  | "audit:view"
  | "staff:manage"
  | "whatsapp:view"
  | "whatsapp:send";

const ALL_PERMISSIONS: Permission[] = [
  "dashboard:view",
  "orders:view",
  "orders:update_status",
  "orders:assign_delivery",
  "orders:cancel_override",
  "orders:refund",
  "orders:add_note",
  "payments:view",
  "payments:view_proof",
  "payments:verify",
  "payments:reject",
  "payments:mark_cod_collected",
  "menu:view",
  "menu:manage",
  "inventory:manage",
  "coupons:manage",
  "settings:view",
  "settings:manage",
  "settings:payments",
  "reports:view",
  "reports:export_csv",
  "customers:view",
  "audit:view",
  "staff:manage",
  "whatsapp:view",
  "whatsapp:send",
];

export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter((p) => p !== "staff:manage"),
  payment_verifier: [
    "dashboard:view",
    "orders:view",
    "orders:add_note",
    "payments:view",
    "payments:view_proof",
    "payments:verify",
    "payments:reject",
    "payments:mark_cod_collected",
    "whatsapp:view",
    "whatsapp:send",
    "audit:view",
  ],
  kitchen_staff: [
    "dashboard:view",
    "orders:view",
    "orders:update_status",
    "orders:add_note",
    "menu:view",
    "inventory:manage",
  ],
  dispatcher: [
    "dashboard:view",
    "orders:view",
    "orders:update_status",
    "orders:assign_delivery",
    "orders:add_note",
    "payments:mark_cod_collected",
    "whatsapp:view",
    "whatsapp:send",
  ],
  support: [
    "dashboard:view",
    "orders:view",
    "orders:add_note",
    "customers:view",
    "payments:view",
    "whatsapp:view",
    "whatsapp:send",
  ],
};

export function hasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Owner",
  admin: "Store Admin",
  payment_verifier: "Payment Verifier",
  kitchen_staff: "Kitchen Staff",
  dispatcher: "Dispatcher",
  support: "Support",
};
