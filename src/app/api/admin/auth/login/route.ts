import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { verifyPassword } from "@/lib/security/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
} from "@/lib/security/session";
import { adminLoginSchema } from "@/lib/validation/schemas";
import { generateId } from "@/lib/utils";
import { ROLE_PERMISSIONS } from "@/lib/auth/permissions";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `admin_login:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const raw = await req.json();
    const parsed = adminLoginSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const email = parsed.data.email.toLowerCase();

    const admin = await repo.findAdminByEmail(email);
    const staff = admin ? null : await repo.findStaffByEmail(email);
    const user = admin ?? staff;
    const collection: "admin_users" | "staff_users" = admin ? "admin_users" : "staff_users";

    if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const nowIso = new Date().toISOString();
    user.lastLoginAt = nowIso;
    user.updatedAt = nowIso;
    if (admin) {
      await repo.upsertAdminUser(admin);
    } else if (staff) {
      await repo.upsertStaffUser(staff);
    }

    await repo.createAuditLog({
      _id: generateId("aud"),
      actorId: user._id,
      actorName: user.name,
      actorRole: user.role,
      action: "auth.login",
      entityType: collection,
      entityId: user._id,
      ipAddress: ip,
      createdAt: nowIso,
    });

    const token = createSessionToken({
      userId: user._id,
      collection,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });

    const res = NextResponse.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: ROLE_PERMISSIONS[user.role],
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(req),
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
