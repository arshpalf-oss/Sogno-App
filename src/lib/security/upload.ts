export type AllowedProofMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

const EXT_MAP: Record<AllowedProofMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/**
 * Inspects file magic bytes to prevent spoofed Content-Type or malicious uploads.
 */
export function detectMimeFromMagicBytes(buf: Buffer): AllowedProofMime | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // PDF: %PDF-
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

export function validateUploadedFile(params: {
  buffer: Buffer;
  allowedMimeTypes: string[];
  maxSizeBytes: number;
  originalName: string;
}):
  | { ok: true; mimeType: AllowedProofMime; ext: string; safeName: string }
  | { ok: false; error: string } {
  if (params.buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (params.buffer.length > params.maxSizeBytes) {
    const mb = (params.maxSizeBytes / (1024 * 1024)).toFixed(1);
    return { ok: false, error: `File exceeds maximum allowed size of ${mb} MB.` };
  }

  const detected = detectMimeFromMagicBytes(params.buffer);
  if (!detected) {
    return {
      ok: false,
      error: "Unsupported or unrecognized file format. Upload a JPG, PNG, WebP image or PDF.",
    };
  }
  if (!params.allowedMimeTypes.includes(detected)) {
    return {
      ok: false,
      error: `File type ${detected} is not currently accepted.`,
    };
  }

  const base = params.originalName
    .replace(/[/\\]/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .slice(0, 60);

  return {
    ok: true,
    mimeType: detected,
    ext: EXT_MAP[detected],
    safeName: base || `upload.${EXT_MAP[detected]}`,
  };
}
