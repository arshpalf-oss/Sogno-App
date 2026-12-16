import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/auth/permissions";
import { getRepository } from "@/lib/db/repository";
import { getAllowedNextStatuses } from "@/lib/domain/state-machine";
import { createSignedProofUrl } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "orders:view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const repo = await getRepository();
  const order = (await repo.findOrderById(id)) ?? (await repo.findOrderByNumber(id));
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const [events, payments, proofs, waLogs, auditLogs, assignments, settings] =
    await Promise.all([
      repo.listOrderEvents(order._id),
      repo.listPaymentRecords(order._id),
      repo.listPaymentProofsByOrder(order._id),
      repo.listWhatsAppLogs(order._id, 50),
      repo.listAuditLogs(200),
      repo.listDeliveryAssignments(order._id),
      repo.getStoreSettings(),
    ]);

  const canViewProof = hasPermission(auth.actor.role, "payments:view_proof");
  const signedProofs = proofs.map((p) => ({
    _id: p._id,
    originalFileName: p.originalFileName,
    mimeType: p.mimeType,
    sizeBytes: p.sizeBytes,
    utrNumber: p.utrNumber,
    customerNote: p.customerNote,
    submittedBy: p.submittedBy,
    uploadedAt: p.uploadedAt,
    signedUrl: canViewProof ? createSignedProofUrl(p._id, 300).url : null,
  }));

  const allowedNextStatuses = getAllowedNextStatuses({
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    fulfillmentType: order.fulfillmentType,
    role: auth.actor.role,
  });

  const { trackingTokenHash: _drop, ...safeOrder } = order;
  void _drop;

  return NextResponse.json({
    order: safeOrder,
    events,
    payments,
    proofs: signedProofs,
    whatsappLogs: waLogs,
    auditLogs: auditLogs.filter((a) => a.entityId === order._id),
    assignments,
    allowedNextStatuses,
    storeInfo: {
      businessName: settings.businessName,
      storeAddress: settings.storeAddress,
      gstin: settings.gstin,
      fssaiNumber: settings.fssaiNumber,
      legalName: settings.legalName,
      supportPhone: settings.supportPhone,
    },
  });
}
