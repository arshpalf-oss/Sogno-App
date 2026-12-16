import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { paymentSettingsUpdateSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:payments");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const settings = await repo.getStoreSettings();
  return NextResponse.json({ paymentSettings: settings.paymentSettings });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req, "settings:payments");
  if (!auth.ok) return auth.response;

  const parsed = paymentSettingsUpdateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payment settings." },
      { status: 400 }
    );
  }

  const repo = await getRepository();
  const current = await repo.getStoreSettings();
  const nowIso = new Date().toISOString();

  const updated = await repo.saveStoreSettings({
    ...current,
    paymentSettings: parsed.data,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "settings.payments_update",
    entityType: "store_settings",
    entityId: current._id,
    before: {
      upiEnabled: current.paymentSettings.upiEnabled,
      upiId: current.paymentSettings.upiId,
      codEnabled: current.paymentSettings.codEnabled,
      paymentDeadlineMinutes: current.paymentSettings.paymentDeadlineMinutes,
    },
    after: {
      upiEnabled: parsed.data.upiEnabled,
      upiId: parsed.data.upiId,
      codEnabled: parsed.data.codEnabled,
      paymentDeadlineMinutes: parsed.data.paymentDeadlineMinutes,
    },
    createdAt: nowIso,
  });

  return NextResponse.json({ paymentSettings: updated.paymentSettings });
}
