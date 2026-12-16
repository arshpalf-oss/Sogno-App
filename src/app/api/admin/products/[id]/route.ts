import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { getISTParts } from "@/lib/domain/time";
import { productSchema } from "@/lib/validation/schemas";
import { generateId, slugify } from "@/lib/utils";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const repo = await getRepository();
  const existing = await repo.findProductById(id);
  if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  const parsed = productSchema.partial().safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid product update." },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const ist = getISTParts(new Date());
  const { variants: variantInputs, ...prodData } = parsed.data;

  const updated = await repo.upsertProduct({
    ...existing,
    ...prodData,
    slug: prodData.slug ? slugify(prodData.slug) : existing.slug,
    updatedAt: nowIso,
  });

  if (variantInputs && variantInputs.length > 0) {
    for (const vi of variantInputs) {
      const varId = vi._id || generateId("var");
      const vDoc = await repo.upsertVariant({
        ...vi,
        _id: varId,
        productId: id,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      if (vDoc.stockScope !== "unlimited") {
        await repo.getOrInitInventory({
          productId: id,
          variantId: vDoc._id,
          scope: vDoc.stockScope,
          dateKey: ist.dateKey,
          slotId: "all",
          defaultCapacity: vDoc.defaultDailyStock,
        });
      }
    }
  }

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "product.update",
    entityType: "product",
    entityId: id,
    before: { name: existing.name, status: existing.status, basePricePaise: existing.basePricePaise },
    after: { name: updated.name, status: updated.status, basePricePaise: updated.basePricePaise },
    createdAt: nowIso,
  });

  return NextResponse.json({ product: updated });
}
