import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getLastFourDigits } from "@/lib/domain/phone";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createOrderTrackingToken } from "@/lib/security/tokens";
import { orderLookupSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `lookup:${ip}`, limit: 15, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many lookup attempts. Please wait briefly." },
      { status: 429 }
    );
  }

  try {
    const raw = await req.json();
    const parsed = orderLookupSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter order number and last 4 phone digits." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const order = await repo.findOrderByNumber(parsed.data.orderNumber);
    if (!order || getLastFourDigits(order.customerSnapshot.phone) !== parsed.data.phoneLast4) {
      return NextResponse.json(
        { error: "No matching order found. Please check your order number and phone digits." },
        { status: 404 }
      );
    }

    const trackingToken = createOrderTrackingToken(
      order.orderNumber,
      order.customerSnapshot.phone
    );

    return NextResponse.json({
      orderNumber: order.orderNumber,
      trackingToken,
      redirectUrl: `/orders/${encodeURIComponent(order.orderNumber)}?t=${trackingToken}`,
    });
  } catch {
    return NextResponse.json({ error: "Lookup failed." }, { status: 500 });
  }
}
