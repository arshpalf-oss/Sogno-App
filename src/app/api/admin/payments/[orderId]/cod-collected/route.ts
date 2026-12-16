import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/services/order.service";
import { markCodCashCollected } from "@/lib/services/payment.service";

const codSchema = z.object({ note: z.string().max(250).optional() });

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireAdminSession(req, "payments:mark_cod_collected");
  if (!auth.ok) return auth.response;

  try {
    const { orderId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = codSchema.safeParse(body);
    const updated = await markCodCashCollected({
      orderId,
      actor: auth.actor,
      note: parsed.success ? parsed.data.note : undefined,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to record cash collection." }, { status: 500 });
  }
}
