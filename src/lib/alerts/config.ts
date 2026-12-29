import "server-only";

export interface AlertsConfig {
  /** Signs the confirmation and unsubscribe links. Changing it breaks the links already sent. */
  secret: string;
  supabaseSecretKey: string;
  resendApiKey: string;
  from: string;
}

/**
 * Email alerts are off until every variable is set. While off, pages show the
 * RSS link instead and no address can be collected.
 */
export function getAlertsConfig(): AlertsConfig | null {
  const secret = process.env.ALERTS_SECRET;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;
  const from = process.env.ALERTS_EMAIL_FROM;
  if (!secret || !supabaseSecretKey || !resendApiKey || !from) return null;
  return { secret, supabaseSecretKey, resendApiKey, from };
}

export function alertsEnabled(): boolean {
  return getAlertsConfig() !== null;
}
