import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { sendOrderWhatsAppNotification } from "@/lib/whatsapp/service";
import { whatsappSendManualSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "whatsapp:send");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = whatsappSendManualSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid template selection." }, { status: 400 });
  }

  const repo = await getRepository();
  const order = await repo.findOrderById(id);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const result = await sendOrderWhatsAppNotification({
    order,
    templateKey: parsed.data.templateKey,
    customMessage: parsed.data.customMessage,
    reason: parsed.data.customMessage,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "whatsapp.manual_send",
    entityType: "order",
    entityId: order._id,
    after: { templateKey: parsed.data.templateKey, sent: result.sent },
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, ...result });
}
