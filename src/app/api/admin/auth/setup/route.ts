import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getRepository } from "@/lib/db/repository";
import { buildSeedData } from "@/lib/db/seed-data";
import { AdminUserModel } from "@/lib/db/models";
import { getEnv, isDemoStoreAllowed, isMongoConfigured } from "@/lib/env";
import { hashPassword } from "@/lib/security/password";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  shouldUseSecureCookie,
} from "@/lib/security/session";
import { ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { generateId } from "@/lib/utils";
import type { AdminUserDoc } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

const setupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters).").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128)
    .regex(/[A-Z]/, "Password needs at least one uppercase letter.")
    .regex(/[a-z]/, "Password needs at least one lowercase letter.")
    .regex(/[0-9]/, "Password needs at least one number."),
  setupCode: z.string().trim().optional(),
});

function safeCodeEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET() {
  if (!isMongoConfigured() && !isDemoStoreAllowed()) {
    return NextResponse.json(
      {
        needsSetup: false,
        requiresSetupCode: false,
        isDemoMode: false,
        error:
          "Database is not connected yet. Add MONGODB_URI (or SOGNO_ALLOW_DEMO_STORE=true) in Vercel Environment Variables and redeploy.",
      },
      { status: 503 }
    );
  }
  try {
    const repo = await getRepository();
    const admins = await repo.listAdminUsers();
    const needsSetup = admins.length === 0;
    const requiresSetupCode = getEnv("ADMIN_SETUP_CODE").length > 0;
    return NextResponse.json({
      needsSetup,
      requiresSetupCode: needsSetup && requiresSetupCode,
      isDemoMode: repo.driver === "memory",
    });
  } catch (err) {
    const e = err as { name?: string; code?: string | number };
    console.error("[admin-setup] GET failed", { name: e?.name ?? "Error", code: e?.code });
    return NextResponse.json(
      { error: "Unable to connect to the database to check setup status." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `admin_setup:${ip}`, limit: 8, windowMs: 15 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many setup attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const repo = await getRepository();
    const existingAdmins = await repo.listAdminUsers();
    if (existingAdmins.length > 0) {
      return NextResponse.json(
        { error: "Store owner account is already set up. Please sign in normally." },
        { status: 403 }
      );
    }

    const raw = await req.json();
    const parsed = setupSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid setup details." },
        { status: 400 }
      );
    }

    const requiredCode = getEnv("ADMIN_SETUP_CODE");
    if (requiredCode && !safeCodeEquals(parsed.data.setupCode ?? "", requiredCode)) {
      return NextResponse.json({ error: "Invalid setup code." }, { status: 403 });
    }

    const nowIso = new Date().toISOString();
    const ownerDoc: AdminUserDoc = {
      _id: "adm_owner",
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: "+910000000000",
      role: "owner",
      passwordHash: hashPassword(parsed.data.password),
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (repo.driver === "mongo") {
      try {
        // Atomic unique-_id create prevents duplicate-owner races on fresh Atlas DBs
        await AdminUserModel.create({
          _id: ownerDoc._id,
          name: ownerDoc.name,
          email: ownerDoc.email,
          phone: ownerDoc.phone,
          role: ownerDoc.role,
          passwordHash: ownerDoc.passwordHash,
          isActive: ownerDoc.isActive,
          sessionVersion: ownerDoc.sessionVersion,
          totpEnabled: ownerDoc.totpEnabled,
          lastLoginAt: ownerDoc.lastLoginAt,
        });
      } catch (err) {
        const code = (err as { code?: number })?.code;
        if (code === 11000) {
          return NextResponse.json(
            { error: "Store owner account was already created. Please sign in." },
            { status: 403 }
          );
        }
        throw err;
      }
    } else {
      await repo.upsertAdminUser(ownerDoc);
    }

    // Seed initial catalog/zones/slots/coupons/settings on an empty database (no demo orders, no extra default passwords!)
    const existingCats = await repo.listCategories();
    if (existingCats.length === 0) {
      const seed = buildSeedData({ includeSampleOrders: false });
      await repo.saveStoreSettings(seed.storeSettings);
      await repo.saveDeliveryConfig(seed.deliveryConfig);
      for (const z of seed.deliveryZones) await repo.upsertDeliveryZone(z);
      for (const s of seed.deliverySlots) await repo.upsertDeliverySlot(s);
      for (const c of seed.categories) await repo.upsertCategory(c);
      for (const p of seed.products) await repo.upsertProduct(p);
      for (const v of seed.variants) await repo.upsertVariant(v);
      for (const inv of seed.inventory) await repo.upsertInventory(inv);
      for (const cpn of seed.coupons) await repo.upsertCoupon(cpn);
    }

    await repo.createAuditLog({
      _id: generateId("aud"),
      actorId: ownerDoc._id,
      actorName: ownerDoc.name,
      actorRole: ownerDoc.role,
      action: "auth.initial_owner_setup",
      entityType: "admin_users",
      entityId: ownerDoc._id,
      ipAddress: ip,
      createdAt: nowIso,
    });

    const token = createSessionToken({
      userId: ownerDoc._id,
      collection: "admin_users",
      role: ownerDoc.role,
      sessionVersion: ownerDoc.sessionVersion,
    });

    const res = NextResponse.json({
      user: {
        id: ownerDoc._id,
        name: ownerDoc.name,
        email: ownerDoc.email,
        role: ownerDoc.role,
        permissions: ROLE_PERMISSIONS[ownerDoc.role],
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
  } catch (err) {
    const e = err as { name?: string; code?: string | number };
    console.error("[admin-setup] POST failed", { name: e?.name ?? "Error", code: e?.code });
    return NextResponse.json({ error: "Setup failed. Please try again." }, { status: 500 });
  }
}
