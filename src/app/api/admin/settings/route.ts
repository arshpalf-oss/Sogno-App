import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:view");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const [settings, deliveryConfig, zones, slots] = await Promise.all([
    repo.getStoreSettings(),
    repo.getDeliveryConfig(),
    repo.listDeliveryZones(),
    repo.listDeliverySlots(),
  ]);

  return NextResponse.json({ settings, deliveryConfig, zones, slots });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const current = await repo.getStoreSettings();
  const patch = (await req.json()) as Record<string, unknown>;

  // Protect paymentSettings from accidental partial overwrite through general settings route
  const { paymentSettings: _ignorePayment, _id: _ignoreId, key: _ignoreKey, ...safePatch } = patch;
  void _ignorePayment;
  void _ignoreId;
  void _ignoreKey;

  const nowIso = new Date().toISOString();
  const updated = await repo.saveStoreSettings({
    ...current,
    ...(safePatch as Partial<typeof current>),
    _id: current._id,
    key: "default",
    paymentSettings: current.paymentSettings,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "settings.store_update",
    entityType: "store_settings",
    entityId: current._id,
    after: { fieldsUpdated: Object.keys(safePatch) },
    createdAt: nowIso,
  });

  return NextResponse.json({ settings: updated });
}
