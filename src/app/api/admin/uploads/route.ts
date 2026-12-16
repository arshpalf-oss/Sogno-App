import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { validateUploadedFile } from "@/lib/security/upload";
import { uploadPublicAsset } from "@/lib/storage/provider";

export async function POST(req: Request) {
  const auth = await requireAdminSession(req, "menu:manage");
  if (!auth.ok) return auth.response;

  try {
    const form = await req.formData();
    const file = form.get("file");
    const prefix = String(form.get("prefix") ?? "asset").replace(/[^a-z0-9_-]/gi, "").slice(0, 20);
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Select an image file to upload." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const check = validateUploadedFile({
      buffer,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      maxSizeBytes: 5 * 1024 * 1024,
      originalName: file.name || "image.jpg",
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const stored = await uploadPublicAsset({
      buffer,
      ext: check.ext,
      mimeType: check.mimeType,
      prefix: prefix || "asset",
    });

    return NextResponse.json({ ok: true, url: stored.publicUrl, storageKey: stored.storageKey });
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
