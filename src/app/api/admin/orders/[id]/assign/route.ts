import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { assignDeliveryResource, ServiceError } from "@/lib/services/order.service";
import { deliveryAssignmentSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "orders:assign_delivery");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const raw = await req.json();
    const parsed = deliveryAssignmentSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid assignment payload." },
        { status: 400 }
      );
    }

    const updated = await assignDeliveryResource({
      orderId: id,
      assigneeType: parsed.data.assigneeType,
      name: parsed.data.name,
      phone: parsed.data.phone,
      externalRef: parsed.data.externalRef,
      notes: parsed.data.notes,
      actor: auth.actor,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Failed to assign delivery." }, { status: 500 });
  }
}
