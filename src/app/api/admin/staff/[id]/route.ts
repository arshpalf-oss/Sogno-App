import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { generateId } from "@/lib/utils";

const toggleSchema = z.object({
  isActive: z.boolean().optional(),
  revokeSessions: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "staff:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = toggleSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const repo = await getRepository();
  const admin = await repo.findAdminById(id);
  const staff = admin ? null : await repo.findStaffById(id);
  const user = admin ?? staff;
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (user._id === auth.actor.id && parsed.data.isActive === false) {
    return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const updated = {
    ...user,
    isActive: parsed.data.isActive ?? user.isActive,
    sessionVersion:
      parsed.data.revokeSessions || parsed.data.isActive === false
        ? user.sessionVersion + 1
        : user.sessionVersion,
    updatedAt: nowIso,
  };

  if (admin) {
    await repo.upsertAdminUser(updated as typeof admin);
  } else if (staff) {
    await repo.upsertStaffUser(updated as typeof staff);
  }

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: auth.actor.id,
    actorName: auth.actor.name,
    actorRole: auth.actor.role,
    action: "staff.update",
    entityType: admin ? "admin_users" : "staff_users",
    entityId: id,
    after: { isActive: updated.isActive, sessionVersion: updated.sessionVersion },
    createdAt: nowIso,
  });

  return NextResponse.json({ ok: true });
}
