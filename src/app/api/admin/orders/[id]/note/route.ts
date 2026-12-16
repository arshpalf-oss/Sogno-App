import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { generateId } from "@/lib/utils";

const noteSchema = z.object({ text: z.string().trim().min(2).max(500) });

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "orders:add_note");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = noteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a note (2–500 characters)." }, { status: 400 });
  }

  const repo = await getRepository();
  const order = await repo.findOrderById(id);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const nowIso = new Date().toISOString();
  const note = {
    id: generateId("note"),
    actorName: auth.actor.name,
    text: sanitizePlainText(parsed.data.text, 500),
    createdAt: nowIso,
  };
  order.internalNotes = [...order.internalNotes, note];
  order.updatedAt = nowIso;
  await repo.updateOrder(order);

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "note_added",
    actorType: auth.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    publicMessage: "Internal note updated by team.",
    internalNote: note.text,
    createdAt: nowIso,
  });

  return NextResponse.json({ ok: true, note });
}
