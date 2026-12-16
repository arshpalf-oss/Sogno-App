import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

const bulkSchema = z.object({
  productIds: z.array(z.string()).min(1),
  status: z.enum([
    "available",
    "out_of_stock",
    "hidden",
    "pre_order",
    "available_later",
    "temporarily_unavailable",
  ]),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const parsed = bulkSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Select products and target status." }, { status: 400 });
  }

  const repo = await getRepository();
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  for (const id of parsed.data.productIds) {
    const prod = await repo.findProductById(id);
    if (!prod) continue;
    await repo.upsertProduct({ ...prod, status: parsed.data.status, updatedAt: nowIso });
    updatedCount++;
  }

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "product.bulk_status",
    entityType: "product",
    entityId: "bulk",
    after: { productIds: parsed.data.productIds, status: parsed.data.status, updatedCount },
    createdAt: nowIso,
  });

  return NextResponse.json({ ok: true, updatedCount });
}
