import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { categorySchema } from "@/lib/validation/schemas";
import { generateId, slugify } from "@/lib/utils";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const repo = await getRepository();
  const cats = await repo.listCategories();
  const existing = cats.find((c) => c._id === id);
  if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 });

  const parsed = categorySchema.partial().safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid category update." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const updated = await repo.upsertCategory({
    ...existing,
    ...parsed.data,
    slug: parsed.data.slug ? slugify(parsed.data.slug) : existing.slug,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "category.update",
    entityType: "category",
    entityId: id,
    before: existing as unknown as Record<string, unknown>,
    after: updated as unknown as Record<string, unknown>,
    createdAt: nowIso,
  });

  return NextResponse.json({ category: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const repo = await getRepository();
  await repo.deleteCategory(id);
  return NextResponse.json({ ok: true });
}
