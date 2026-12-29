import "server-only";
import type { AlertsConfig } from "./config";
import type { Email } from "./digest";

// Test hook, like SOCRATA_ORIGIN_OVERRIDE: send to a local mock instead of Resend.
const RESEND_ORIGIN = process.env.RESEND_ORIGIN_OVERRIDE || "https://api.resend.com";

export class EmailQuotaError extends Error {}

/**
 * Sends one email through Resend. The provider lives only in this file. The
 * idempotency key makes a repeated call within 24 h a no-op, so a run that is
 * cut short or started twice does not send the same message again.
 */
export async function sendEmail(
  config: AlertsConfig,
  message: Email & { to: string; idempotencyKey: string; headers?: Record<string, string> }
): Promise<void> {
  const res = await fetch(`${RESEND_ORIGIN}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": message.idempotencyKey,
    },
    body: JSON.stringify({
      from: config.from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: message.headers,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (res.ok) return;
  // Never log the address: errors go to the hosting logs.
  if (res.status === 429) throw new EmailQuotaError("Resend 429: rate or quota limit");
  throw new Error(`Resend ${res.status}`);
}
