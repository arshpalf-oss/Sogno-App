import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { isDemoStoreAllowed, isMongoConfigured } = await import("@/lib/env");
    if (!isMongoConfigured() && !isDemoStoreAllowed()) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          service: "sogno-api",
          message:
            "Set MONGODB_URI (production) or SOGNO_ALLOW_DEMO_STORE=true (demo preview) in environment variables.",
          timestamp: new Date().toISOString(),
        },
        { status: 503 }
      );
    }
    const repo = await getRepository();
    const settings = await repo.getStoreSettings();
    return NextResponse.json({
      ok: true,
      service: "sogno-api",
      store: settings.businessName,
      city: settings.city,
      driver: repo.driver,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
