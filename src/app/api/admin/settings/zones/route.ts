import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

const zoneSchema = z.object({
  _id: z.string().optional(),
  code: z.string().trim().min(2).max(24).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  pins: z.array(z.string().regex(/^\d{6}$/)).default([]),
  localities: z.array(z.string().trim().min(2)).default([]),
  estimatedDistanceKm: z.number().min(0).max(50),
  feeOverridePaise: z.number().int().min(0).nullable().default(null),
  minOrderOverridePaise: z.number().int().min(0).nullable().default(null),
  codAllowed: z.boolean().default(true),
  isBlocked: z.boolean().default(false),
  blockReason: z.string().max(200).optional(),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:view");
  if (!auth.ok) return auth.response;
  const repo = await getRepository();
  return NextResponse.json({ zones: await repo.listDeliveryZones() });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  const parsed = zoneSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid zone." }, { status: 400 });
  }
  const repo = await getRepository();
  const doc = await repo.upsertDeliveryZone({
    ...parsed.data,
    _id: parsed.data._id || generateId("zone"),
    updatedAt: new Date().toISOString(),
  });
  return NextResponse.json({ zone: doc });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Zone id required." }, { status: 400 });
  const repo = await getRepository();
  await repo.deleteDeliveryZone(id);
  return NextResponse.json({ ok: true });
}
