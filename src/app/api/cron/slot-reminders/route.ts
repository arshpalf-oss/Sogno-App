import { NextResponse } from "next/server";
import { getCronSecret } from "@/lib/env";
import { sendUpcomingSlotReminders } from "@/lib/services/expiry.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${getCronSecret()}`) {
    return NextResponse.json({ error: "Unauthorized cron call." }, { status: 401 });
  }
  const result = await sendUpcomingSlotReminders();
  return NextResponse.json({ ok: true, ...result });
}

export async function POST(req: Request) {
  return GET(req);
}
