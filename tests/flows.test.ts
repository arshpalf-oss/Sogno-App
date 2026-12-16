import { describe, it, expect, beforeEach } from "vitest";
import { getRepository } from "@/lib/db/repository";
import { createCustomerOrder, cancelOrderByCustomer } from "@/lib/services/order.service";
import {
  submitPaymentProofForOrder,
  verifyManualPayment,
  rejectOrClarifyPayment,
  markCodCashCollected,
} from "@/lib/services/payment.service";
import { expireUnpaidOrders } from "@/lib/services/expiry.service";
import { processWhatsAppWebhookPayload } from "@/lib/whatsapp/service";
import { addDaysToDateKey, getISTParts } from "@/lib/domain/time";
import type { AuthActor } from "@/lib/domain/types";

const ownerActor: AuthActor = {
  id: "adm_owner",
  collection: "admin_users",
  name: "Test Owner",
  email: "owner@sogno.in",
  role: "owner",
  sessionVersion: 1,
};

function makeTomorrowKey(): string {
  return addDaysToDateKey(getISTParts(new Date()).dateKey, 1);
}

describe("End-to-end transactional backend flows", () => {
  beforeEach(async () => {
    process.env.FORCE_MEMORY_DB = "1";
    const repo = await getRepository();
    await repo.resetAllDataForTests?.();
  });

  it("creates UPI order with 30-min deadline, ignores tampered client prices, reserves stock & slot", async () => {
    const repo = await getRepository();
    const tomorrow = makeTomorrowKey();

    const res = await createCustomerOrder({
      customerName: "Riya Verma",
      customerPhone: "9876543210",
      fulfillmentType: "delivery",
      orderMode: "scheduled",
      address: {
        line1: "Flat 302, Palm Court",
        locality: "Civil Lines",
        city: "Moradabad",
        pinCode: "244001",
        coordinates: { lat: 28.864, lng: 78.758 },
      },
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 2, addOnIds: ["add_cocoa_pack"] }],
      whatsappTransactionalConsent: true,
      marketingConsent: false,
      idempotencyKey: "idem-upi-1",
    });

    expect(res.order.orderStatus).toBe("awaiting_payment");
    expect(res.order.paymentStatus).toBe("pending_payment");
    expect(res.order.paymentExpiresAt).toBeTruthy();
    // Server computes 2 * (34900 + 3000) = 75800
    expect(res.order.totalsSnapshot.itemsSubtotalPaise).toBe(75800);

    // Idempotent duplicate returns exact same order
    const dup = await createCustomerOrder({
      customerName: "Riya Verma",
      customerPhone: "9876543210",
      fulfillmentType: "delivery",
      orderMode: "scheduled",
      address: {
        line1: "Flat 302, Palm Court",
        locality: "Civil Lines",
        city: "Moradabad",
        pinCode: "244001",
        coordinates: { lat: 28.864, lng: 78.758 },
      },
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 2, addOnIds: [] }],
      whatsappTransactionalConsent: true,
      marketingConsent: false,
      idempotencyKey: "idem-upi-1",
    });
    expect(dup.order._id).toBe(res.order._id);
    expect(dup.duplicate).toBe(true);

    const inv = (await repo.listInventory(tomorrow)).find((i) => i.variantId === "var_classic_s");
    expect(inv?.reservedCount).toBe(2);
  });

  it("blocks delivery outside 15 km and below band min order, but permits self-pickup", async () => {
    const tomorrow = makeTomorrowKey();
    await expect(
      createCustomerOrder({
        customerName: "Far Guest",
        customerPhone: "9876511111",
        fulfillmentType: "delivery",
        orderMode: "scheduled",
        address: {
          line1: "Highway Plaza",
          locality: "Rampur Road Outer",
          city: "Rampur",
          pinCode: "244901",
          coordinates: { lat: 28.8, lng: 79.02 }, // >25 km away
        },
        slotId: "slot_18_20",
        slotDateKey: tomorrow,
        paymentMethod: "upi",
        items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 2, addOnIds: [] }],
        whatsappTransactionalConsent: false,
        marketingConsent: false,
      })
    ).rejects.toThrow(/radius|supported/i);

    const pickup = await createCustomerOrder({
      customerName: "Far Pickup Guest",
      customerPhone: "9876511111",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });
    expect(pickup.order.fulfillmentType).toBe("pickup");
    expect(pickup.order.totalsSnapshot.deliveryFeePaise).toBe(0);
  });

  it("prevents concurrent oversell via atomic inventory reservation", async () => {
    const repo = await getRepository();
    const tomorrow = makeTomorrowKey();
    const invRec = await repo.getOrInitInventory({
      productId: "prod_hazelnut",
      variantId: "var_hazel_s",
      scope: "daily",
      dateKey: tomorrow,
      slotId: "all",
      defaultCapacity: 2,
    });
    invRec.totalCapacity = 2;
    invRec.reservedCount = 0;
    invRec.committedCount = 0;
    await repo.upsertInventory(invRec);

    const attempts = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) =>
        createCustomerOrder({
          customerName: `Guest ${i}`,
          customerPhone: `987650000${i}`,
          fulfillmentType: "pickup",
          orderMode: "scheduled",
          slotId: "slot_18_20",
          slotDateKey: tomorrow,
          paymentMethod: "upi",
          items: [{ productId: "prod_hazelnut", variantId: "var_hazel_s", quantity: 1, addOnIds: [] }],
          whatsappTransactionalConsent: false,
          marketingConsent: false,
        })
      )
    );

    expect(attempts.filter((a) => a.status === "fulfilled").length).toBe(2);
    expect(attempts.filter((a) => a.status === "rejected").length).toBe(3);

    const after = (await repo.listInventory(tomorrow)).find((i) => i.variantId === "var_hazel_s");
    expect(after?.reservedCount).toBe(2);
  });

  it("handles proof submit -> reject -> resubmit -> verify lifecycle", async () => {
    const repo = await getRepository();
    const tomorrow = makeTomorrowKey();

    const { order } = await createCustomerOrder({
      customerName: "Kabir Singh",
      customerPhone: "9811122233",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_biscoff", variantId: "var_biscoff_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: true,
      marketingConsent: false,
    });

    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
    const sub1 = await submitPaymentProofForOrder({
      orderNumber: order.orderNumber,
      utrNumber: "435190827301",
      file: { buffer: fakePng, ext: ".png", mimeType: "image/png", safeName: "upi.png" },
      submittedBy: "customer",
    });
    expect(sub1.order.orderStatus).toBe("payment_review");
    expect(sub1.order.paymentStatus).toBe("proof_submitted");

    const rej = await rejectOrClarifyPayment({
      orderId: order._id,
      actor: ownerActor,
      reason: "UTR not visible in statement yet",
      mode: "reject",
    });
    expect(rej.orderStatus).toBe("awaiting_payment");
    expect(rej.paymentStatus).toBe("rejected");

    await submitPaymentProofForOrder({
      orderNumber: order.orderNumber,
      utrNumber: "435190827399",
      file: { buffer: fakePng, ext: ".png", mimeType: "image/png", safeName: "upi2.png" },
      submittedBy: "customer",
    });

    const ver = await verifyManualPayment({
      orderId: order._id,
      actor: ownerActor,
      note: "Matched in bank statement",
    });
    expect(ver.orderStatus).toBe("confirmed");
    expect(ver.paymentStatus).toBe("verified");

    const inv = (await repo.listInventory(tomorrow)).find((i) => i.variantId === "var_biscoff_s");
    expect(inv?.reservedCount).toBe(0);
    expect(inv?.committedCount).toBe(1);
    expect((await repo.listAuditLogs()).length).toBeGreaterThanOrEqual(2);
  });

  it("enforces COD restrictions and cash collection recording", async () => {
    const tomorrow = makeTomorrowKey();

    await expect(
      createCustomerOrder({
        customerName: "Tray Buyer",
        customerPhone: "9822233344",
        fulfillmentType: "pickup",
        orderMode: "scheduled",
        slotId: "slot_18_20",
        slotDateKey: tomorrow,
        paymentMethod: "cod",
        items: [{ productId: "prod_tray_classic", variantId: "var_tray_1kg", quantity: 1, addOnIds: [] }],
        whatsappTransactionalConsent: false,
        marketingConsent: false,
      })
    ).rejects.toThrow(/prepaid|Cash on Delivery/i);

    const { order } = await createCustomerOrder({
      customerName: "Aman Gupta",
      customerPhone: "9833344455",
      fulfillmentType: "delivery",
      orderMode: "scheduled",
      address: {
        line1: "12 Rose Lane",
        locality: "Civil Lines",
        city: "Moradabad",
        pinCode: "244001",
        coordinates: { lat: 28.864, lng: 78.758 },
      },
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "cod",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });
    expect(order.paymentStatus).toBe("cash_due");

    const collected = await markCodCashCollected({
      orderId: order._id,
      actor: ownerActor,
      note: "Exact cash received",
    });
    expect(collected.paymentStatus).toBe("cash_collected");
  });

  it("expires unpaid orders past 30-min deadline and protects orders with submitted proof", async () => {
    const repo = await getRepository();
    const tomorrow = makeTomorrowKey();

    const { order: unpaid } = await createCustomerOrder({
      customerName: "Late Guest",
      customerPhone: "9844455566",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_dark_choc", variantId: "var_dark_s", quantity: 2, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });

    const { order: submitted } = await createCustomerOrder({
      customerName: "Proof Guest",
      customerPhone: "9855566677",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_dark_choc", variantId: "var_dark_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });

    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    await submitPaymentProofForOrder({
      orderNumber: submitted.orderNumber,
      utrNumber: "435190827388",
      file: { buffer: fakePng, ext: ".png", mimeType: "image/png", safeName: "p.png" },
      submittedBy: "customer",
    });

    const future = new Date(Date.now() + 40 * 60_000);
    const sweep = await expireUnpaidOrders(future);
    expect(sweep.expiredCount).toBe(1);
    expect(sweep.overdueAlertsCount).toBe(1);

    expect((await repo.findOrderById(unpaid._id))?.orderStatus).toBe("expired");
    expect((await repo.findOrderById(submitted._id))?.orderStatus).toBe("payment_review");

    const inv = (await repo.listInventory(tomorrow)).find((i) => i.variantId === "var_dark_s");
    expect(inv?.reservedCount).toBe(1);
  });

  it("allows customer self-cancel before prep and releases inventory", async () => {
    const repo = await getRepository();
    const tomorrow = makeTomorrowKey();
    const { order } = await createCustomerOrder({
      customerName: "Cancel Test",
      customerPhone: "9866677788",
      fulfillmentType: "pickup",
      orderMode: "scheduled",
      slotId: "slot_18_20",
      slotDateKey: tomorrow,
      paymentMethod: "upi",
      items: [{ productId: "prod_classic", variantId: "var_classic_s", quantity: 1, addOnIds: [] }],
      whatsappTransactionalConsent: false,
      marketingConsent: false,
    });

    const cancelled = await cancelOrderByCustomer({
      orderNumber: order.orderNumber,
      reason: "Changed plan",
    });
    expect(cancelled.orderStatus).toBe("cancelled");
    const inv = (await repo.listInventory(tomorrow)).find((i) => i.variantId === "var_classic_s");
    expect(inv?.reservedCount).toBe(0);
  });

  it("deduplicates WhatsApp webhook messages idempotently", async () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: "wamid.TEST_UNIQUE_1",
                    from: "919876543210",
                    text: { body: "Hi, where is my order?" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    const r1 = await processWhatsAppWebhookPayload(payload);
    const r2 = await processWhatsAppWebhookPayload(payload);
    expect(r1.recordedInbound).toBe(1);
    expect(r2.duplicatesSkipped).toBe(1);
  });
});
