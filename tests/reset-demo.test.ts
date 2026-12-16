import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { GET, POST } from "@/app/api/admin/settings/reset-demo/route";
import { createMemoryRepository } from "@/lib/db/memory-store";
import { setRepositoryForTests, getRepository } from "@/lib/db/repository";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/security/session";
import { createCustomerOrder } from "@/lib/services/order.service";
import { addDaysToDateKey, getISTParts } from "@/lib/domain/time";

function makeAuthHeaders(role: "owner" | "admin" | "kitchen_staff", userId: string, col: "admin_users" | "staff_users") {
  const token = createSessionToken({
    userId,
    collection: col,
    role,
    sessionVersion: 1,
  });
  return {
    "content-type": "application/json",
    cookie: `${SESSION_COOKIE_NAME}=${token}`,
  };
}

describe("Owner-only Clear Demo Data endpoint", () => {
  beforeEach(async () => {
    process.env.FORCE_MEMORY_DB = "1";
    const repo = await createMemoryRepository({ persist: false, includeSampleOrders: true });
    setRepositoryForTests(repo);
  });

  afterEach(() => {
    setRepositoryForTests(null);
  });

  it("blocks unauthenticated users (401) and non-owners (403)", async () => {
    const anon = await GET(new Request("http://localhost:3000/api/admin/settings/reset-demo"));
    expect(anon.status).toBe(401);

    const staff = await GET(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        headers: makeAuthHeaders("kitchen_staff", "stf_kitchen", "staff_users"),
      })
    );
    expect(staff.status).toBe(403);

    const repo = await getRepository();
    await repo.upsertAdminUser({
      _id: "adm_second",
      name: "Second Admin",
      email: "admin2@sogno.in",
      phone: "+919876500099",
      role: "admin",
      passwordHash: "unused",
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const nonOwnerAdmin = await POST(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        method: "POST",
        headers: makeAuthHeaders("admin", "adm_second", "admin_users"),
        body: JSON.stringify({ clearSampleOrders: true, confirmText: "CLEAR" }),
      })
    );
    expect(nonOwnerAdmin.status).toBe(403);
  });

  it("requires confirmText=CLEAR and at least one checkbox", async () => {
    const badConfirm = await POST(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        method: "POST",
        headers: makeAuthHeaders("owner", "adm_owner", "admin_users"),
        body: JSON.stringify({ clearSampleOrders: true, confirmText: "yes" }),
      })
    );
    expect(badConfirm.status).toBe(400);

    const emptyOpts = await POST(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        method: "POST",
        headers: makeAuthHeaders("owner", "adm_owner", "admin_users"),
        body: JSON.stringify({ confirmText: "CLEAR" }),
      })
    );
    expect(emptyOpts.status).toBe(400);
  });

  it("clears only sample demo order while preserving a real customer order and owner account", async () => {
    const tomorrow = addDaysToDateKey(getISTParts(new Date()).dateKey, 1);
    const { order: realOrder } = await createCustomerOrder({
      customerName: "Real Guest",
      customerPhone: "9876543210",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });

    const beforeRes = await GET(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        headers: makeAuthHeaders("owner", "adm_owner", "admin_users"),
      })
    );
    expect(beforeRes.status).toBe(200);
    const before = await beforeRes.json();
    expect(before.counts.demoOrders).toBe(1);
    expect(before.counts.totalOrders).toBe(2);

    const clearRes = await POST(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        method: "POST",
        headers: makeAuthHeaders("owner", "adm_owner", "admin_users"),
        body: JSON.stringify({
          clearSampleOrders: true,
          clearDemoStaff: true,
          confirmText: "CLEAR",
        }),
      })
    );
    expect(clearRes.status).toBe(200);
    const cleared = await clearRes.json();
    expect(cleared.deleted.deletedOrders).toBe(1);
    expect(cleared.deleted.deletedStaff).toBe(3);
    expect(cleared.counts.demoOrders).toBe(0);
    expect(cleared.counts.totalOrders).toBe(1);
    expect(cleared.counts.demoStaff).toBe(0);

    const repo = await getRepository();
    expect(await repo.findOrderById(realOrder._id)).not.toBeNull();
    expect(await repo.findAdminById("adm_owner")).not.toBeNull();
    expect((await repo.listAuditLogs()).some((l) => l.action === "settings.clear_demo_data")).toBe(
      true
    );
  });

  it("can clear all orders + demo catalog while keeping owner, settings, zones, and slots intact", async () => {
    const res = await POST(
      new Request("http://localhost:3000/api/admin/settings/reset-demo", {
        method: "POST",
        headers: makeAuthHeaders("owner", "adm_owner", "admin_users"),
        body: JSON.stringify({
          clearAllOrders: true,
          clearDemoCatalog: true,
          confirmText: "CLEAR",
        }),
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.counts.totalOrders).toBe(0);
    expect(body.counts.totalCustomers).toBe(0);
    expect(body.counts.totalNotifications).toBe(0);
    expect(body.counts.demoCatalogProducts).toBe(0);
    expect(body.counts.demoCoupons).toBe(0);

    const repo = await getRepository();
    expect(await repo.findAdminById("adm_owner")).not.toBeNull();
    expect((await repo.listDeliveryZones()).length).toBeGreaterThan(0);
    expect((await repo.listDeliverySlots()).length).toBeGreaterThan(0);
    expect((await repo.getStoreSettings()).businessName).toBe("Sogno");
  });
});
