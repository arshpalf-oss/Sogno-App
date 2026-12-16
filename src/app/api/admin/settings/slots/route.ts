import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

const slotSchema = z.object({
  _id: z.string().optional(),
  code: z.string().trim().min(2).max(24).transform((s) => s.toUpperCase()),
  label: z.string().trim().min(3).max(80),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  fulfillmentType: z.enum(["delivery", "pickup", "both"]).default("both"),
  maxOrders: z.number().int().min(1).max(200),
  leadTimeMinutes: z.number().int().min(0).max(1440),
  codAllowed: z.boolean().default(true),
  blackoutDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).default([]),
  sortOrder: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:view");
  if (!auth.ok) return auth.response;
  const repo = await getRepository();
  return NextResponse.json({ slots: await repo.listDeliverySlots() });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  const parsed = slotSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid slot." }, { status: 400 });
  }
  const repo = await getRepository();
  const existingSlots = await repo.listDeliverySlots();
  const existing = parsed.data._id ? existingSlots.find((s) => s._id === parsed.data._id) : undefined;
  const doc = await repo.upsertDeliverySlot({
    ...parsed.data,
    _id: parsed.data._id || generateId("slot"),
    bookedByDate: existing?.bookedByDate ?? {},
    updatedAt: new Date().toISOString(),
  });
  return NextResponse.json({ slot: doc });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Slot id required." }, { status: 400 });
  const repo = await getRepository();
  await repo.deleteDeliverySlot(id);
  return NextResponse.json({ ok: true });
}
