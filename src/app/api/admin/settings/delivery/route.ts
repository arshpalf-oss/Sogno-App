import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { deliveryConfigUpdateSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:view");
  if (!auth.ok) return auth.response;
  const repo = await getRepository();
  return NextResponse.json({ deliveryConfig: await repo.getDeliveryConfig() });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;

  const parsed = deliveryConfigUpdateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid delivery configuration." },
      { status: 400 }
    );
  }

  const repo = await getRepository();
  const current = await repo.getDeliveryConfig();
  const nowIso = new Date().toISOString();

  const updated = await repo.saveDeliveryConfig({
    ...current,
    ...parsed.data,
    _id: current._id,
    key: "default",
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "settings.delivery_update",
    entityType: "delivery_configuration",
    entityId: current._id,
    before: { maxRadiusKm: current.maxRadiusKm, feeMode: current.feeMode },
    after: { maxRadiusKm: updated.maxRadiusKm, feeMode: updated.feeMode },
    createdAt: nowIso,
  });

  return NextResponse.json({ deliveryConfig: updated });
}
