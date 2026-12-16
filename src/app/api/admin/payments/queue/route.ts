import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/auth/permissions";
import { getRepository } from "@/lib/db/repository";
import { createSignedProofUrl } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminSession(req, "payments:view");
  if (!auth.ok) return auth.response;

  const repo = await getRepository();
  const [orders, allProofs] = await Promise.all([
    repo.listOrders({ limit: 300 }),
    Promise.resolve([]),
  ]);
  void allProofs;

  const canViewProof = hasPermission(auth.actor.role, "payments:view_proof");
  const queueOrders = orders
    .filter(
      (o) =>
        ["proof_submitted", "under_review", "pending_payment", "rejected", "cash_due"].includes(
          o.paymentStatus
        ) && !["cancelled", "expired"].includes(o.orderStatus)
    )
    .sort((a, b) => {
      const rank = (s: string) =>
        s === "proof_submitted"
          ? 0
          : s === "under_review"
          ? 1
          : s === "pending_payment"
          ? 2
          : s === "rejected"
          ? 3
          : 4;
      const diff = rank(a.paymentStatus) - rank(b.paymentStatus);
      if (diff !== 0) return diff;
      const expA = a.paymentExpiresAt ? new Date(a.paymentExpiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      const expB = b.paymentExpiresAt ? new Date(b.paymentExpiresAt).getTime() : Number.MAX_SAFE_INTEGER;
      return expA - expB;
    });

  const enriched = await Promise.all(
    queueOrders.map(async (o) => {
      const proofs = await repo.listPaymentProofsByOrder(o._id);
      const { trackingTokenHash: _drop, ...safe } = o;
      void _drop;
      return {
        ...safe,
        proofs: proofs.map((p) => ({
          _id: p._id,
          mimeType: p.mimeType,
          originalFileName: p.originalFileName,
          utrNumber: p.utrNumber,
          uploadedAt: p.uploadedAt,
          signedUrl: canViewProof ? createSignedProofUrl(p._id, 300).url : null,
        })),
      };
    })
  );

  return NextResponse.json({
    queue: enriched,
    serverNow: new Date().toISOString(),
  });
}
