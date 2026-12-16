import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/guard";
import { getRepository } from "@/lib/db/repository";
import { normalizeIndianPhone } from "@/lib/domain/phone";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "customers:view");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const phone = url.searchParams.get("phone");
  const repo = await getRepository();

  if (phone) {
    const normalized = normalizeIndianPhone(phone) ?? phone;
    const [customer, orders] = await Promise.all([
      repo.findCustomerByPhone(normalized),
      repo.listOrdersByPhone(normalized),
    ]);
    return NextResponse.json({ customer, orders });
  }

  return NextResponse.json({ customers: await repo.listCustomers() });
}

const patchSchema = z.object({
  normalizedPhone: z.string(),
  isCodBlocked: z.boolean().optional(),
  notes: z.string().max(400).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req, "orders:cancel_override");
  if (!auth.ok) return auth.response;

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const repo = await getRepository();
  const cust = await repo.findCustomerByPhone(parsed.data.normalizedPhone);
  if (!cust) return NextResponse.json({ error: "Customer not found." }, { status: 404 });

  const updated = await repo.upsertCustomer({
    ...cust,
    isCodBlocked: parsed.data.isCodBlocked ?? cust.isCodBlocked,
    notes: parsed.data.notes ?? cust.notes,
    updatedAt: new Date().toISOString(),
  });
  return NextResponse.json({ customer: updated });
}
