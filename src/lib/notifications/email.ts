import { getEnv } from "../env";
import { logError, logInfo } from "../monitoring/logger";

export async function sendInternalAlertEmail(params: {
  subject: string;
  text: string;
}): Promise<boolean> {
  const provider = getEnv("EMAIL_PROVIDER", "none");
  const apiKey = getEnv("RESEND_API_KEY");
  const to = getEnv("INTERNAL_ALERT_EMAIL");
  const from = getEnv("EMAIL_FROM", "Sogno Alerts <noreply@sogno.in>");

  if (provider !== "resend" || !apiKey || !to) {
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject: params.subject, text: params.text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      logError("internal_email_failed", new Error(`HTTP ${res.status}`));
      return false;
    }
    logInfo("internal_email_sent", { subject: params.subject });
    return true;
  } catch (err) {
    logError("internal_email_error", err);
    return false;
  }
}
