import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { getISTParts } from "@/lib/domain/time";
import { getAdminCatalogData } from "@/lib/services/catalog.service";
import { productSchema } from "@/lib/validation/schemas";
import { generateId, slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "menu:view");
  if (!auth.ok) return auth.response;
  return NextResponse.json(await getAdminCatalogData());
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const parsed = productSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid product data." },
      { status: 400 }
    );
  }

  const repo = await getRepository();
  const nowIso = new Date().toISOString();
  const ist = getISTParts(new Date());
  const prodId = generateId("prod");
  const { variants: variantInputs, ...prodData } = parsed.data;

  const product = await repo.upsertProduct({
    ...prodData,
    _id: prodId,
    slug: slugify(prodData.slug || prodData.name),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const savedVariants = [];
  const toCreate =
    variantInputs && variantInputs.length > 0
      ? variantInputs
      : [
          {
            sku: `SOG-${slugify(product.name).slice(0, 8).toUpperCase()}-${Date.now().toString().slice(-3)}`,
            name: prodData.servingSize || "Standard",
            servingSize: prodData.servingSize || "1 portion",
            pricePaise: prodData.basePricePaise,
            stockScope: "daily" as const,
            defaultDailyStock: 15,
            isDefault: true,
            isAvailable: true,
            sortOrder: 1,
          },
        ];

  for (const vi of toCreate) {
    const vDoc = await repo.upsertVariant({
      ...vi,
      _id: vi._id || generateId("var"),
      productId: prodId,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    savedVariants.push(vDoc);
    if (vDoc.stockScope !== "unlimited") {
      await repo.getOrInitInventory({
        productId: prodId,
        variantId: vDoc._id,
        scope: vDoc.stockScope,
        dateKey: ist.dateKey,
        slotId: "all",
        defaultCapacity: vDoc.defaultDailyStock,
      });
    }
  }

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "product.create",
    entityType: "product",
    entityId: prodId,
    after: { name: product.name, status: product.status },
    createdAt: nowIso,
  });

  return NextResponse.json({ product, variants: savedVariants }, { status: 201 });
}
