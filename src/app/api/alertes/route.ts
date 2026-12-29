import { z } from "zod";
import { SITE_URL, SOCRATA_BASE_URL } from "@/config/constants";
import { getAlertsConfig } from "@/lib/alerts/config";
import { renderConfirmation } from "@/lib/alerts/digest";
import { sendEmail } from "@/lib/alerts/email";
import { requestAlert, undoRequest } from "@/lib/alerts/store";
import { createToken } from "@/lib/alerts/tokens";
import { isAmbiguousCompanyId } from "@/lib/company-identity";
import { socrataFetch } from "@/lib/socrata";

const Body = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  kind: z.enum(["empresa", "organisme"]),
  id: z.string().trim().min(1).max(300),
  /** Honeypot: people never see this field. */
  website: z.string().optional(),
});

// Best effort per server instance and never stored; the limits that hold are in the database.
const HOURLY_REQUESTS_PER_IP = 10;
const recent = new Map<string, number[]>();

function tooManyRequests(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((at) => now - at < 3_600_000);
  hits.push(now);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, hits);
  return hits.length > HOURLY_REQUESTS_PER_IP;
}

/** The target must exist in the open data, and its name comes from there, not from the visitor. */
async function resolveTargetName(kind: "empresa" | "organisme", id: string): Promise<string | null> {
  // Masked ids belong to several self-employed people, not to one company.
  if (kind === "empresa" && isAmbiguousCompanyId(id)) return null;
  const quoted = `'${id.replace(/'/g, "''")}'`;
  const rows = await socrataFetch<{ name?: string }>(
    SOCRATA_BASE_URL,
    kind === "empresa"
      ? {
          $select: "denominacio_adjudicatari as name",
          $where: `identificacio_adjudicatari = ${quoted} AND denominacio_adjudicatari IS NOT NULL`,
          $limit: "1",
        }
      : { $select: "nom_organ as name", $where: `nom_organ = ${quoted}`, $limit: "1" },
    "Alerts",
    false
  );
  return rows[0]?.name?.trim() || null;
}

/** Sign-up for an email alert: stores it as pending and sends the confirmation link. */
export async function POST(request: Request) {
  const config = getAlertsConfig();
  if (!config) return Response.json({ error: "disabled" }, { status: 404 });
  // JSON only: a form on another site cannot send it without a CORS preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "invalid" }, { status: 415 });
  }
  if (tooManyRequests(request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown")) {
    return Response.json({ error: "busy" }, { status: 429 });
  }

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { email, kind, id, website } = parsed.data;
  if (website) return Response.json({ ok: true });

  try {
    const name = await resolveTargetName(kind, id);
    if (!name) return Response.json({ error: "invalid" }, { status: 400 });

    const result = await requestAlert(config, { email, kind, targetId: id, targetName: name });
    if (result.status === "busy") return Response.json({ error: "busy" }, { status: 429 });
    if (result.status === "send" && result.subscription_id) {
      const token = createToken(config.secret, "confirm", result.subscription_id);
      try {
        await sendEmail(config, {
          ...renderConfirmation(kind, name, `${SITE_URL}/alertes/confirma?t=${token}`),
          to: email,
          idempotencyKey: `confirm/${result.subscription_id}/${Date.now()}`,
        });
      } catch (error) {
        await undoRequest(config, result.subscription_id);
        throw error;
      }
    }
    // Same answer whether or not the address was already signed up.
    return Response.json({ ok: true });
  } catch (error) {
    console.error("alert sign-up failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "failed" }, { status: 502 });
  }
}
