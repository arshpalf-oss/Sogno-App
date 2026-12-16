import { NextResponse } from "next/server";
import { getSessionActor } from "@/lib/auth/guard";
import { ROLE_PERMISSIONS } from "@/lib/auth/permissions";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const actor = await getSessionActor(req);
  if (!actor) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      id: actor.id,
      name: actor.name,
      email: actor.email,
      role: actor.role,
      permissions: ROLE_PERMISSIONS[actor.role],
    },
  });
}
