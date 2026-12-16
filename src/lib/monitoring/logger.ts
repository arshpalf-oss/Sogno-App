import { getEnv } from "../env";

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "secret",
  "authorization",
  "storageKey",
  "bankAccountNumber",
  "utrNumber",
  "accessToken",
  "customerPhone",
  "phone",
]);

function scrubMeta(obj?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(key)) {
      out[key] = "[REDACTED]";
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      out[key] = scrubMeta(val as Record<string, unknown>);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === "test") return;
  console.info(
    JSON.stringify({
      level: "info",
      ts: new Date().toISOString(),
      service: "sogno",
      event,
      meta: scrubMeta(meta),
    })
  );
}

export function logError(
  event: string,
  err: unknown,
  meta?: Record<string, unknown>
): void {
  const message = err instanceof Error ? err.message : String(err);
  if (process.env.NODE_ENV !== "test") {
    console.error(
      JSON.stringify({
        level: "error",
        ts: new Date().toISOString(),
        service: "sogno",
        event,
        error: message,
        meta: scrubMeta(meta),
      })
    );
  }

  // Optional Sentry forwarding hook when SENTRY_DSN is configured
  const sentryDsn = getEnv("SENTRY_DSN");
  if (sentryDsn) {
    // Kept lightweight without hard native dependencies; integrate @sentry/nextjs when deploying with DSN
    void sentryDsn;
  }
}
