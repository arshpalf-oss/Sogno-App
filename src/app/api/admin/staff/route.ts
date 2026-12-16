import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { hashPassword } from "@/lib/security/password";
import { staffCreateSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "staff:manage");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const [admins, staff] = await Promise.all([
    repo.listAdminUsers(),
    repo.listStaffUsers(),
  ]);

  const users = [
    ...admins.map(({ passwordHash: _p, totpSecretEncrypted: _t, ...u }) => {
      void _p;
      void _t;
      return { ...u, collection: "admin_users" as const };
    }),
    ...staff.map(({ passwordHash: _p, totpSecretEncrypted: _t, ...u }) => {
      void _p;
      void _t;
      return { ...u, collection: "staff_users" as const };
    }),
  ];

  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "staff:manage");
  if (!auth.ok) return auth.response;

  const parsed = staffCreateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid user payload." },
      { status: 400 }
    );
  }

  const repo = await getRepository();
  const email = parsed.data.email.toLowerCase();
  const existing = (await repo.findAdminByEmail(email)) ?? (await repo.findStaffByEmail(email));
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const nowIso = new Date().toISOString();
  const isAdmin = parsed.data.role === "owner" || parsed.data.role === "admin";
  const base = {
    _id: generateId(isAdmin ? "adm" : "stf"),
    name: parsed.data.name,
    email,
    phone: parsed.data.phone,
    passwordHash: hashPassword(parsed.data.password),
    isActive: parsed.data.isActive,
    sessionVersion: 1,
    totpEnabled: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isAdmin) {
    await repo.upsertAdminUser({ ...base, role: parsed.data.role as "owner" | "admin" });
  } else {
    await repo.upsertStaffUser({
      ...base,
      role: parsed.data.role as "payment_verifier" | "kitchen_staff" | "dispatcher" | "support",
    });
  }

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "staff.create",
    entityType: isAdmin ? "admin_users" : "staff_users",
    entityId: base._id,
    after: { name: base.name, email: base.email, role: parsed.data.role },
    createdAt: nowIso,
  });

  return NextResponse.json({ ok: true, id: base._id }, { status: 201 });
}
