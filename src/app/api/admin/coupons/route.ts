import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { couponSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "coupons:manage");
  if (!auth.ok) return auth.response;
  const repo = await getRepository();
  const [coupons, redemptions] = await Promise.all([
    repo.listCoupons(),
    repo.listCouponRedemptions(),
  ]);
  return NextResponse.json({ coupons, redemptions });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "coupons:manage");
  if (!auth.ok) return auth.response;

  const parsed = couponSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid coupon." }, { status: 400 });
  }

  const repo = await getRepository();
  const existing = await repo.findCouponByCode(parsed.data.code);
  if (existing) {
    return NextResponse.json({ error: `Coupon code "${parsed.data.code}" already exists.` }, { status: 409 });
  }

  const nowIso = new Date().toISOString();
  const coupon = await repo.upsertCoupon({
    ...parsed.data,
    _id: generateId("cpn"),
    usedCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "coupon.create",
    entityType: "coupon",
    entityId: coupon._id,
    after: { code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue },
    createdAt: nowIso,
  });

  return NextResponse.json({ coupon }, { status: 201 });
}
