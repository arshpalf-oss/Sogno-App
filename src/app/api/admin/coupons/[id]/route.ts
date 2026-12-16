import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { couponSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "coupons:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const repo = await getRepository();
  const list = await repo.listCoupons();
  const existing = list.find((c) => c._id === id);
  if (!existing) return NextResponse.json({ error: "Coupon not found." }, { status: 404 });

  const parsed = couponSchema.partial().safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon update." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const updated = await repo.upsertCoupon({ ...existing, ...parsed.data, updatedAt: nowIso });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "coupon.update",
    entityType: "coupon",
    entityId: id,
    before: { isActive: existing.isActive, discountValue: existing.discountValue },
    after: { isActive: updated.isActive, discountValue: updated.discountValue },
    createdAt: nowIso,
  });

  return NextResponse.json({ coupon: updated });
}
