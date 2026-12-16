import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "orders:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const repo = await getRepository();
  const orders = await repo.listOrders({
    orderStatus: url.searchParams.get("orderStatus") || undefined,
    paymentStatus: url.searchParams.get("paymentStatus") || undefined,
    fulfillmentType: url.searchParams.get("fulfillmentType") || undefined,
    search: url.searchParams.get("search") || undefined,
    dateFrom: url.searchParams.get("dateFrom") || undefined,
    dateTo: url.searchParams.get("dateTo") || undefined,
    limit: 250,
  });

  const area = url.searchParams.get("area")?.toLowerCase().trim();
  const filtered = area
    ? orders.filter((o) =>
        (o.deliveryCalcSnapshot.zoneName ?? o.addressSnapshot?.locality ?? "pickup")
          .toLowerCase()
          .includes(area)
      )
    : orders;

  return NextResponse.json({
    orders: filtered.map((o) => {
      const { trackingTokenHash: _drop, ...safe } = o;
      void _drop;
      return safe;
    }),
  });
}
