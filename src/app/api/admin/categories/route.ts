import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { categorySchema } from "@/lib/validation/schemas";
import { generateId, slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "menu:view");
  if (!auth.ok) return auth.response;
  const repo = await getRepository();
  return NextResponse.json({ categories: await repo.listCategories() });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  const parsed = categorySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid category." }, { status: 400 });
  }

  const repo = await getRepository();
  const nowIso = new Date().toISOString();
  const doc = await repo.upsertCategory({
    _id: generateId("cat"),
    name: parsed.data.name,
    slug: slugify(parsed.data.slug || parsed.data.name),
    description: parsed.data.description,
    imageUrl: parsed.data.imageUrl,
    status: parsed.data.status,
    sortOrder: parsed.data.sortOrder,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "category.create",
    entityType: "category",
    entityId: doc._id,
    after: doc as unknown as Record<string, unknown>,
    createdAt: nowIso,
  });

  return NextResponse.json({ category: doc }, { status: 201 });
}
