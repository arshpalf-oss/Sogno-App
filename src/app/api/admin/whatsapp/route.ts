import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { WHATSAPP_TEMPLATE_CATALOG } from "@/lib/whatsapp/templates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "whatsapp:view");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const logs = await repo.listWhatsAppLogs(undefined, 200);
  return NextResponse.json({
    logs,
    templates: Object.entries(WHATSAPP_TEMPLATE_CATALOG).map(([key, info]) => ({
      key,
      ...info,
    })),
  });
}
