import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getSessionActor } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/auth/permissions";
import { verifySignedProofUrl } from "@/lib/security/tokens";
import { readLocalFileBuffer } from "@/lib/storage/provider";

export const dynamic = "force-dynamic";

/**
 * Access-controlled private payment proof media route.
 * Requires EITHER a valid short-lived HMAC signed URL (exp + sig)
 * OR an authenticated admin/staff session with `payments:view_proof`.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ proofId: string }> }
) {
  const { proofId } = await context.params;
  const url = new URL(req.url);
  const exp = url.searchParams.get("exp");
  const sig = url.searchParams.get("sig");

  const sigCheck = verifySignedProofUrl(proofId, exp, sig);
  if (!sigCheck.ok) {
    const actor = await getSessionActor(req);
    if (!actor || !hasPermission(actor.role, "payments:view_proof")) {
      return NextResponse.json(
        { error: sigCheck.reason ?? "Unauthorized payment proof access." },
        { status: 403 }
      );
    }
  }

  const repo = await getRepository();
  const proof = await repo.findPaymentProofById(proofId);
  if (!proof) {
    return NextResponse.json({ error: "Payment proof not found." }, { status: 404 });
  }

  if (proof.storageProvider === "local") {
    const buf = await readLocalFileBuffer("proofs", proof.storageKey);
    if (!buf) {
      return NextResponse.json({ error: "Stored proof file missing." }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": proof.mimeType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="${proof.originalFileName.replace(/"/g, "")}"`,
      },
    });
  }

  // External authenticated storage redirect (Vercel Blob / Cloudinary)
  return NextResponse.redirect(proof.storageKey, 302);
}
