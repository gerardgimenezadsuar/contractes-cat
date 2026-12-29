import { getAlertsConfig } from "@/lib/alerts/config";
import { removeAlerts } from "@/lib/alerts/store";
import { readToken } from "@/lib/alerts/tokens";

/**
 * Unsubscribes. Two callers:
 * - mail apps' own "unsubscribe" button (RFC 8058): token in the URL, removes everything;
 * - the buttons on /alertes/gestiona: token in the form, plus `id` to remove a single alert.
 */
export async function POST(request: Request) {
  const config = getAlertsConfig();
  if (!config) return new Response("Not found", { status: 404 });
  const form = await request.formData().catch(() => null);
  const formToken = form?.get("t");
  const token = formToken ?? new URL(request.url).searchParams.get("t");
  const subscriberId = readToken(config.secret, "manage", token);
  if (!subscriberId) return new Response("Enllaç no vàlid", { status: 400 });

  const id = form?.get("id");
  if (id != null && !/^[0-9a-f-]{36}$/.test(String(id))) return new Response("Petició no vàlida", { status: 400 });
  await removeAlerts(config, subscriberId, id == null ? null : String(id));
  if (!formToken) return new Response("OK");
  return new Response(null, { status: 303, headers: { Location: `/alertes/gestiona?t=${token}` } });
}
