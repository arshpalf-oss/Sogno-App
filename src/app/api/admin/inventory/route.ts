import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { getISTParts } from "@/lib/domain/time";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

const inventoryUpdateSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  totalCapacity: z.number().int().min(0).nullable(),
  lowStockThreshold: z.number().int().min(0).default(4),
  returnToStockAt: z.string().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "menu:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const dateKey = url.searchParams.get("dateKey") || getISTParts(new Date()).dateKey;
  const repo = await getRepository();
  const [products, variants, inventory] = await Promise.all([
    repo.listProducts(),
    repo.listVariants(),
    repo.listInventory(dateKey),
  ]);

  const rows = variants.map((v) => {
    const prod = products.find((p) => p._id === v.productId);
    const inv = inventory.find((i) => i.variantId === v._id);
    const totalCapacity = inv ? inv.totalCapacity : v.defaultDailyStock;
    const reservedCount = inv?.reservedCount ?? 0;
    const committedCount = inv?.committedCount ?? 0;
    return {
      productId: v.productId,
      productName: prod?.name ?? "Unknown",
      productStatus: prod?.status ?? "available",
      variantId: v._id,
      variantName: v.name,
      sku: v.sku,
      scope: v.stockScope,
      dateKey,
      totalCapacity,
      reservedCount,
      committedCount,
      available:
        totalCapacity === null
          ? null
          : Math.max(0, totalCapacity - reservedCount - committedCount),
      lowStockThreshold: inv?.lowStockThreshold ?? 4,
      returnToStockAt: inv?.returnToStockAt,
    };
  });

  return NextResponse.json({ dateKey, rows });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req, "inventory:manage");
  if (!auth.ok) return auth.response;

  const parsed = inventoryUpdateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid stock update." }, { status: 400 });
  }

  const repo = await getRepository();
  const variant = await repo.findVariantById(parsed.data.variantId);
  if (!variant) return NextResponse.json({ error: "Variant not found." }, { status: 404 });

  const dateKey = parsed.data.dateKey || getISTParts(new Date()).dateKey;
  const inv = await repo.getOrInitInventory({
    productId: parsed.data.productId,
    variantId: parsed.data.variantId,
    scope: variant.stockScope,
    dateKey,
    slotId: "all",
    defaultCapacity: parsed.data.totalCapacity,
  });

  const nowIso = new Date().toISOString();
  const updated = await repo.upsertInventory({
    ...inv,
    totalCapacity: parsed.data.totalCapacity,
    lowStockThreshold: parsed.data.lowStockThreshold,
    returnToStockAt: parsed.data.returnToStockAt,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "inventory.update",
    entityType: "inventory",
    entityId: updated._id,
    before: { totalCapacity: inv.totalCapacity },
    after: { totalCapacity: updated.totalCapacity, dateKey },
    createdAt: nowIso,
  });

  return NextResponse.json({ inventory: updated });
}
