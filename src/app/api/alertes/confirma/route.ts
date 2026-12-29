import { getAlertsConfig } from "@/lib/alerts/config";
import { confirmAlert } from "@/lib/alerts/store";
import { createToken, readToken } from "@/lib/alerts/tokens";

const redirect = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/** Posted by the button on /alertes/confirma (mail scanners open links, but don't press buttons). */
export async function POST(request: Request) {
  const config = getAlertsConfig();
  if (!config) return new Response("Not found", { status: 404 });
  const form = await request.formData().catch(() => null);
  const subscriptionId = readToken(config.secret, "confirm", form?.get("t"));
  const subscriberId = subscriptionId ? await confirmAlert(config, subscriptionId) : null;
  if (!subscriberId) return redirect("/alertes/confirma");
  return redirect(`/alertes/gestiona?t=${createToken(config.secret, "manage", subscriberId)}&ok=1`);
}
