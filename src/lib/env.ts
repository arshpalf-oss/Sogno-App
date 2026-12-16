const isProd = process.env.NODE_ENV === "production";

export function getEnv(name: string, fallback = ""): string {
  const val = process.env[name];
  return val !== undefined ? val.trim() : fallback;
}

export function isMongoConfigured(): boolean {
  return getEnv("MONGODB_URI").length > 0;
}

export function isDemoStoreAllowed(): boolean {
  if (getEnv("SOGNO_ALLOW_DEMO_STORE") === "true") return true;
  if (!isProd && !isMongoConfigured()) return true;
  return false;
}

export function getStorageDriver(): "mongo" | "memory" {
  if (isMongoConfigured()) return "mongo";
  if (isDemoStoreAllowed()) return "memory";
  throw new Error(
    "Database configuration error: MONGODB_URI is required in production. Set MONGODB_URI or explicitly enable SOGNO_ALLOW_DEMO_STORE=true for non-production demo mode."
  );
}

export function getSessionSecret(): string {
  const secret = getEnv("SESSION_SECRET");
  if (secret.length >= 16) return secret;
  if (isProd && !isDemoStoreAllowed()) {
    throw new Error("SESSION_SECRET must be set (minimum 16 chars) in production.");
  }
  return "dev-only-sogno-session-secret-change-in-prod-32chars";
}

export function getTrackingTokenSecret(): string {
  const secret = getEnv("TRACKING_TOKEN_SECRET");
  if (secret.length >= 16) return secret;
  if (isProd && !isDemoStoreAllowed()) {
    throw new Error("TRACKING_TOKEN_SECRET must be set in production.");
  }
  return "dev-only-sogno-tracking-secret-change-in-prod-32chars";
}

export function getMediaSigningSecret(): string {
  const secret = getEnv("MEDIA_SIGNING_SECRET");
  if (secret.length >= 16) return secret;
  if (isProd && !isDemoStoreAllowed()) {
    throw new Error("MEDIA_SIGNING_SECRET must be set in production.");
  }
  return "dev-only-sogno-media-secret-change-in-prod-32chars";
}

export function getCronSecret(): string {
  const secret = getEnv("CRON_SECRET");
  if (secret.length >= 8) return secret;
  if (isProd && !isDemoStoreAllowed()) {
    throw new Error("CRON_SECRET must be set in production.");
  }
  return "dev-only-sogno-cron-secret";
}

export function getAppBaseUrl(): string {
  const explicit = getEnv("NEXT_PUBLIC_APP_URL");
  if (explicit) return explicit.replace(/\/$/, "");
  const vercelUrl = getEnv("VERCEL_URL");
  if (vercelUrl) return `https://${vercelUrl}`;
  return "http://localhost:3000";
}
