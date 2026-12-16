/**
 * Exact IDs inserted by `src/lib/db/seed-data.ts` and `memory-store.ts`.
 * Used by the owner-only "Clear Demo Data" tool so real store records are never matched by accident.
 */
export const DEMO_ORDER_IDS = ["ord_demo1"] as const;
export const DEMO_CUSTOMER_IDS = ["cust_demo1"] as const;
export const DEMO_PAYMENT_IDS = ["pay_demo1"] as const;
export const DEMO_EVENT_IDS = ["evt_demo1", "evt_demo2"] as const;
export const DEMO_WA_IDS = ["wal_demo1"] as const;
export const DEMO_NOTIFICATION_IDS = ["notif_demo1"] as const;

export const DEMO_STAFF_IDS = ["stf_verifier", "stf_kitchen", "stf_dispatch"] as const;

export const DEMO_CATEGORY_IDS = ["cat_classic", "cat_artisan", "cat_trays"] as const;
export const DEMO_PRODUCT_IDS = [
  "prod_classic",
  "prod_biscoff",
  "prod_dark_choc",
  "prod_hazelnut",
  "prod_pistachio",
  "prod_mango",
  "prod_tray_classic",
] as const;
export const DEMO_VARIANT_IDS = [
  "var_classic_s",
  "var_classic_duo",
  "var_biscoff_s",
  "var_biscoff_duo",
  "var_dark_s",
  "var_dark_duo",
  "var_hazel_s",
  "var_pista_s",
  "var_pista_duo",
  "var_mango_s",
  "var_tray_1kg",
  "var_tray_15kg",
] as const;
export const DEMO_COUPON_IDS = ["cpn_welcome", "cpn_sweet10"] as const;

export interface ClearDemoDataOptions {
  clearSampleOrders?: boolean;
  clearAllOrders?: boolean;
  clearDemoStaff?: boolean;
  clearDemoCatalog?: boolean;
}

export interface DemoDataCounts {
  demoOrders: number;
  demoStaff: number;
  demoCatalogProducts: number;
  demoCoupons: number;
  totalOrders: number;
  totalCustomers: number;
  totalNotifications: number;
  totalWhatsAppLogs: number;
}

export interface ClearDemoDataResult {
  deletedOrders: number;
  deletedCustomers: number;
  deletedPayments: number;
  deletedNotifications: number;
  deletedWhatsAppLogs: number;
  deletedStaff: number;
  deletedCategories: number;
  deletedProducts: number;
  deletedVariants: number;
  deletedInventory: number;
  deletedCoupons: number;
}
