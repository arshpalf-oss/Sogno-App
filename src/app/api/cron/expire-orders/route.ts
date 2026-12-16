import { NextResponse } from "next/server";
import { getCronSecret } from "@/lib/env";
import { expireUnpaidOrders } from "@/lib/services/expiry.service";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: Request): boolean {
  const auth = req.headers.get("authorization") ?? "";
  return auth === `Bearer ${getCronSecret()}`;
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized cron call." }, { status: 401 });
  }
  const result = await expireUnpaidOrders();
  return NextResponse.json({ ok: true, ...result });
}

export async function POST(req: Request) {
  return GET(req);
}
