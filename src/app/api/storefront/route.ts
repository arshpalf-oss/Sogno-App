import { NextResponse } from "next/server";
import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { logError } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getPublicStorefrontData();
    return NextResponse.json(data);
  } catch (err) {
    logError("storefront_get_error", err);
    return NextResponse.json(
      { error: "Unable to load menu right now. Please try again." },
      { status: 500 }
    );
  }
}
