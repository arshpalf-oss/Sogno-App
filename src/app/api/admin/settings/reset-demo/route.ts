import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

const resetDemoSchema = z.object({
  clearSampleOrders: z.boolean().default(false),
  clearAllOrders: z.boolean().default(false),
  clearDemoStaff: z.boolean().default(false),
  clearDemoCatalog: z.boolean().default(false),
  confirmText: z.literal("CLEAR", {
    errorMap: () => ({ message: 'Type CLEAR in all caps to confirm.' }),
  }),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  if (auth.actor.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Store Owner can inspect or clear demo data." },
      { status: 403 }
    );
  }

  try {
    const repo = await getRepository();
    const counts = await repo.getDemoDataCounts();
    return NextResponse.json({
      isOwner: true,
      driver: repo.driver,
      counts,
    });
  } catch (err) {
    const e = err as { name?: string; code?: string | number };
    console.error("[reset-demo] GET failed", { name: e?.name ?? "Error", code: e?.code });
    return NextResponse.json({ error: "Unable to load data counts." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "settings:manage");
  if (!auth.ok) return auth.response;
  if (auth.actor.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Store Owner can clear demo or test data." },
      { status: 403 }
    );
  }

  try {
    const raw = await req.json();
    const parsed = resetDemoSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid confirmation request." },
        { status: 400 }
      );
    }

    const { clearSampleOrders, clearAllOrders, clearDemoStaff, clearDemoCatalog } = parsed.data;
    if (!clearSampleOrders && !clearAllOrders && !clearDemoStaff && !clearDemoCatalog) {
      return NextResponse.json(
        { error: "Select at least one data group to clear." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const deleted = await repo.clearDemoData({
      clearSampleOrders,
      clearAllOrders,
      clearDemoStaff,
      clearDemoCatalog,
    });
    const countsAfter = await repo.getDemoDataCounts();

    await repo.createAuditLog({
      _id: generateId("aud"),
      actorId: auth.actor.id,
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "settings.clear_demo_data",
      entityType: "database",
      entityId: repo.driver,
      after: {
        options: { clearSampleOrders, clearAllOrders, clearDemoStaff, clearDemoCatalog },
        deleted,
      },
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      deleted,
      counts: countsAfter,
      driver: repo.driver,
    });
  } catch (err) {
    const e = err as { name?: string; code?: string | number };
    console.error("[reset-demo] POST failed", { name: e?.name ?? "Error", code: e?.code });
    return NextResponse.json({ error: "Failed to clear data. Please try again." }, { status: 500 });
  }
}
