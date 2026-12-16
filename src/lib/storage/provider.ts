import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getEnv } from "../env";

export type StorageProviderKind = "local" | "vercel-blob" | "cloudinary";

export interface StoredFileResult {
  provider: StorageProviderKind;
  storageKey: string;
  publicUrl?: string;
}

function getStorageProvider(): StorageProviderKind {
  const raw = getEnv("STORAGE_PROVIDER", "local").toLowerCase().replace(/_/g, "-");
  if (raw === "vercel-blob" || raw === "cloudinary") return raw;
  return "local";
}

function getLocalBaseDir(): string {
  const explicit = getEnv("LOCAL_UPLOAD_DIR");
  if (explicit) return path.resolve(process.cwd(), explicit);
  if (process.env.VERCEL) return path.join("/tmp", "sogno-uploads");
  return path.resolve(process.cwd(), ".sogno-uploads");
}

function ensureSafeLocalPath(scope: "proofs" | "public", filename: string): string {
  const safe = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safe) throw new Error("Invalid file key.");
  const dir = path.join(getLocalBaseDir(), scope);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, safe);
}

export async function uploadPrivateProof(params: {
  buffer: Buffer;
  ext: string;
  mimeType: string;
  orderNumber: string;
}): Promise<StoredFileResult> {
  const provider = getStorageProvider();
  const key = `proof-${params.orderNumber.replace(/[^A-Z0-9-]/gi, "")}-${crypto
    .randomBytes(6)
    .toString("hex")}.${params.ext}`;

  if (provider === "vercel-blob" && getEnv("BLOB_READ_WRITE_TOKEN")) {
    const token = getEnv("BLOB_READ_WRITE_TOKEN");
    const uploadUrl = `https://blob.vercel-storage.com/proofs/${key}`;
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${token}`,
        "x-content-type": params.mimeType,
        "x-add-random-suffix": "1",
      },
      body: new Uint8Array(params.buffer),
    });
    if (!res.ok) throw new Error("Failed to store payment proof in Vercel Blob.");
    const data = (await res.json()) as { url: string };
    return { provider: "vercel-blob", storageKey: data.url };
  }

  if (
    provider === "cloudinary" &&
    getEnv("CLOUDINARY_CLOUD_NAME") &&
    getEnv("CLOUDINARY_API_KEY") &&
    getEnv("CLOUDINARY_API_SECRET")
  ) {
    const cloud = getEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = getEnv("CLOUDINARY_API_KEY");
    const apiSecret = getEnv("CLOUDINARY_API_SECRET");
    const folder = `${getEnv("CLOUDINARY_UPLOAD_FOLDER", "sogno")}/proofs`;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const toSign = `folder=${folder}&timestamp=${timestamp}&type=authenticated${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(params.buffer)], { type: params.mimeType }), key);
    form.append("api_key", apiKey);
    form.append("timestamp", timestamp);
    form.append("folder", folder);
    form.append("type", "authenticated");
    form.append("signature", signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error("Failed to store payment proof in Cloudinary.");
    const data = (await res.json()) as { public_id: string; secure_url: string };
    return { provider: "cloudinary", storageKey: data.secure_url };
  }

  // Private local disk (outside public/)
  const filePath = ensureSafeLocalPath("proofs", key);
  fs.writeFileSync(filePath, params.buffer);
  return { provider: "local", storageKey: key };
}

export async function uploadPublicAsset(params: {
  buffer: Buffer;
  ext: string;
  mimeType: string;
  prefix?: string;
}): Promise<StoredFileResult> {
  const provider = getStorageProvider();
  const key = `${params.prefix ?? "asset"}-${Date.now()}-${crypto
    .randomBytes(4)
    .toString("hex")}.${params.ext}`;

  if (provider === "vercel-blob" && getEnv("BLOB_READ_WRITE_TOKEN")) {
    const token = getEnv("BLOB_READ_WRITE_TOKEN");
    const res = await fetch(`https://blob.vercel-storage.com/public/${key}`, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${token}`,
        "x-content-type": params.mimeType,
        "x-access": "public",
      },
      body: new Uint8Array(params.buffer),
    });
    if (!res.ok) throw new Error("Failed to upload image to Vercel Blob.");
    const data = (await res.json()) as { url: string };
    return { provider: "vercel-blob", storageKey: key, publicUrl: data.url };
  }

  if (
    provider === "cloudinary" &&
    getEnv("CLOUDINARY_CLOUD_NAME") &&
    getEnv("CLOUDINARY_API_KEY") &&
    getEnv("CLOUDINARY_API_SECRET")
  ) {
    const cloud = getEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = getEnv("CLOUDINARY_API_KEY");
    const apiSecret = getEnv("CLOUDINARY_API_SECRET");
    const folder = `${getEnv("CLOUDINARY_UPLOAD_FOLDER", "sogno")}/public`;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(params.buffer)], { type: params.mimeType }), key);
    form.append("api_key", apiKey);
    form.append("timestamp", timestamp);
    form.append("folder", folder);
    form.append("signature", signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error("Failed to upload image to Cloudinary.");
    const data = (await res.json()) as { secure_url: string };
    return { provider: "cloudinary", storageKey: key, publicUrl: data.secure_url };
  }

  const filePath = ensureSafeLocalPath("public", key);
  fs.writeFileSync(filePath, params.buffer);
  return {
    provider: "local",
    storageKey: key,
    publicUrl: `/api/media/public/${encodeURIComponent(key)}`,
  };
}

export async function readLocalFileBuffer(
  scope: "proofs" | "public",
  storageKey: string
): Promise<Buffer | null> {
  const safe = path.basename(storageKey).replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safe) return null;
  const fullPath = path.join(getLocalBaseDir(), scope, safe);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}
