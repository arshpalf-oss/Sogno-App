import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "audit:view");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const logs = await repo.listAuditLogs(300);
  return NextResponse.json({ logs });
}
