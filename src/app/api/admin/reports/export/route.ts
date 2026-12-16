import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { fromPaise } from "@/lib/domain/money";
import { buildCsvDocument } from "@/lib/security/sanitize";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "reports:export_csv");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const dateFrom = url.searchParams.get("dateFrom") || undefined;
  const dateTo = url.searchParams.get("dateTo") || undefined;

  const repo = await getRepository();
  const orders = await repo.listOrders({ dateFrom, dateTo, limit: 2000 });

  const headers = [
    "Order Number",
    "Created At",
    "Customer Name",
    "Phone",
    "Fulfillment",
    "Area / Zone",
    "Distance (km)",
    "Payment Method",
    "Payment Status",
    "Order Status",
    "Items Subtotal (INR)",
    "Discount (INR)",
    "Coupon",
    "Packaging (INR)",
    "Delivery Fee (INR)",
    "Tax (INR)",
    "Grand Total (INR)",
    "Refunded (INR)",
    "UTR Reference",
  ];

  const rows = orders.map((o) => [
    o.orderNumber,
    o.createdAt,
    o.customerSnapshot.name,
    o.customerSnapshot.phone,
    o.fulfillmentType,
    o.deliveryCalcSnapshot.zoneName || o.addressSnapshot?.locality || "Self-Pickup",
    o.deliveryCalcSnapshot.distanceKm,
    o.paymentMethod,
    o.paymentStatus,
    o.orderStatus,
    fromPaise(o.totalsSnapshot.itemsSubtotalPaise),
    fromPaise(o.totalsSnapshot.discountPaise),
    o.totalsSnapshot.couponCode || "",
    fromPaise(o.totalsSnapshot.packagingFeePaise),
    fromPaise(o.totalsSnapshot.deliveryFeePaise),
    fromPaise(o.totalsSnapshot.taxPaise),
    fromPaise(o.totalsSnapshot.grandTotalPaise),
    fromPaise(o.totalsSnapshot.refundedTotalPaise ?? 0),
    o.latestUtrNumber || "",
  ]);

  const csv = buildCsvDocument(headers, rows);

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "reports.export_csv",
    entityType: "report",
    entityId: "orders_csv",
    after: { rowCount: rows.length, dateFrom, dateTo },
    createdAt: new Date().toISOString(),
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sogno-orders-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
