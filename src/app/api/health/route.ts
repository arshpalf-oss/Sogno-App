import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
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
