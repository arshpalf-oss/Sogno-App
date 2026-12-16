import { NextResponse } from "next/server";
import { getRepository } from "../db/repository";
import type { AuthActor } from "../domain/types";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../security/session";
import { hasPermission, type Permission } from "./permissions";

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function getSessionActor(req: Request): Promise<AuthActor | null> {
  const rawToken = parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  const payload = verifySessionToken(rawToken);
  if (!payload) return null;

  const repo = await getRepository();
  const user =
    payload.col === "admin_users"
      ? await repo.findAdminById(payload.sub)
      : await repo.findStaffById(payload.sub);

  if (!user || !user.isActive || user.sessionVersion !== payload.sv) {
    return null;
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    collection: payload.col,
    sessionVersion: user.sessionVersion,
  };
}

export async function requireAdminSession(
  req: Request,
  permission?: Permission
): Promise<
  | { ok: true; actor: AuthActor }
  | { ok: false; response: NextResponse }
> {
  const actor = await getSessionActor(req);
  if (!actor) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in to the admin panel." },
        { status: 401 }
      ),
    };
  }
  if (permission && !hasPermission(actor.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Permission denied (${permission}) for role ${actor.role}.` },
        { status: 403 }
      ),
    };
  }
  return { ok: true, actor };
}
