import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getAdminDashboardStats } from "@/lib/services/report.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "dashboard:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const dateFrom = url.searchParams.get("dateFrom") || undefined;
  const dateTo = url.searchParams.get("dateTo") || undefined;

  const stats = await getAdminDashboardStats(dateFrom, dateTo);
  return NextResponse.json(stats);
}
