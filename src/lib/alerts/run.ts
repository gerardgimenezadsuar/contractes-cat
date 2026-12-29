import "server-only";
import { SITE_URL, SOCRATA_BASE_URL } from "@/config/constants";
import { socrataFetch } from "@/lib/socrata";
import type { AlertsConfig } from "./config";
import { catalanLocalTime, renderDigest, selectNews, type AlertNews, type DueAlert, type PublicationRow } from "./digest";
import { EmailQuotaError, sendEmail } from "./email";
import { dueAlerts, markNotified } from "./store";
import { createToken } from "./tokens";

const FIELDS =
  "id_intern, fase_publicacio, nom_organ, identificacio_adjudicatari, denominacio_adjudicatari, denominacio, objecte_contracte, import_adjudicacio_amb_iva, pressupost_licitacio_amb_1, pressupost_licitacio_amb, termini_presentacio_ofertes, data_publicacio_anunci, data_publicacio_adjudicacio, data_publicacio_contracte, data_publicacio_formalitzacio, enllac_publicacio";
const PAGE_SIZE = 10_000;
const TARGETS_PER_QUERY = 40;
// Stay under Resend's default limit (2 requests a second).
const SEND_INTERVAL_MS = 550;
// The route may run for 300 s. Whoever is left goes first the next day.
const SEND_BUDGET_MS = 220_000;
// If the job was down for long, don't dig up more than this.
const MAX_LOOKBACK_DAYS = 30;

const quote = (value: string) => `'${value.replace(/'/g, "''")}'`;

/**
 * The newest publication in the dataset. It is refreshed once a day, so this,
 * and not the clock, is how far the alerts can be considered up to date.
 */
async function latestPublication(now: string): Promise<string | null> {
  const columns = ["data_publicacio_anunci", "data_publicacio_adjudicacio", "data_publicacio_contracte"];
  const results = await Promise.all(
    columns.map((column) =>
      socrataFetch<{ latest?: string }>(
        SOCRATA_BASE_URL,
        { $select: `max(${column}) as latest`, $where: `${column} <= '${now}'` },
        "Alerts",
        false
      )
    )
  );
  return results.map((rows) => rows[0]?.latest ?? "").sort().at(-1) || null;
}

async function fetchPublications(alerts: DueAlert[], until: string, oldest: string): Promise<PublicationRow[]> {
  const rows: PublicationRow[] = [];
  for (const kind of ["empresa", "organisme"] as const) {
    const column = kind === "empresa" ? "identificacio_adjudicatari" : "nom_organ";
    const ofKind = alerts.filter((alert) => alert.kind === kind);
    const targets = [...new Set(ofKind.map((alert) => alert.target_id))];
    for (let i = 0; i < targets.length; i += TARGETS_PER_QUERY) {
      const batch = targets.slice(i, i + TARGETS_PER_QUERY);
      const since = ofKind
        .filter((alert) => batch.includes(alert.target_id))
        .reduce((min, alert) => (alert.notified_until < min ? alert.notified_until : min), until);
      const from = quote(since < oldest ? oldest : since);
      const published = [
        `data_publicacio_adjudicacio > ${from}`,
        `data_publicacio_contracte > ${from}`,
        `(data_publicacio_formalitzacio > ${from} AND data_publicacio_adjudicacio IS NULL)`,
        ...(kind === "organisme" ? [`(fase_publicacio = 'Anunci de licitació' AND data_publicacio_anunci > ${from})`] : []),
      ].join(" OR ");
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const page = await socrataFetch<PublicationRow>(
          SOCRATA_BASE_URL,
          {
            $select: FIELDS,
            $where: `${column} in (${batch.map(quote).join(",")}) AND fase_publicacio != 'Anul·lació' AND (${published})`,
            $order: "id_intern",
            $limit: String(PAGE_SIZE),
            $offset: String(offset),
          },
          "Alerts",
          false
        );
        rows.push(...page);
        if (page.length < PAGE_SIZE) break;
      }
    }
  }
  return rows;
}

export interface RunSummary {
  dryRun: boolean;
  until: string | null;
  alerts: number;
  /** People with something new. */
  recipients: number;
  sent: number;
  failed: number;
  /** Not reached for lack of time or email quota; retried in the next run. */
  pending: number;
}

/** The daily job: one digest per person with what is new in all their alerts. */
export async function runAlerts(config: AlertsConfig, { dryRun }: { dryRun: boolean }): Promise<RunSummary> {
  const startedAt = Date.now();
  const summary: RunSummary = { dryRun, until: null, alerts: 0, recipients: 0, sent: 0, failed: 0, pending: 0 };

  const until = await latestPublication(catalanLocalTime(new Date()));
  if (!until) throw new Error("No publication dates in the dataset");
  summary.until = until;
  const oldest = new Date(Date.parse(`${until}Z`) - MAX_LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 23);

  const alerts = await dueAlerts(config);
  summary.alerts = alerts.length;
  const behind = alerts.filter((alert) => alert.notified_until < until);
  if (behind.length === 0) return summary;

  const news = selectNews(behind, await fetchPublications(behind, until, oldest), until);
  const bySubscriber = new Map<string, AlertNews[]>();
  const nothingNew: string[] = [];
  for (const item of news) {
    if (item.awards.length + item.tenders.length === 0) {
      nothingNew.push(item.alert.id);
      continue;
    }
    const list = bySubscriber.get(item.alert.subscriber_id);
    if (list) list.push(item);
    else bySubscriber.set(item.alert.subscriber_id, [item]);
  }
  summary.recipients = bySubscriber.size;
  summary.pending = bySubscriber.size;
  if (dryRun) return summary;

  if (nothingNew.length > 0) await markNotified(config, nothingNew, until);

  for (const [subscriberId, items] of bySubscriber) {
    if (Date.now() - startedAt > SEND_BUDGET_MS) break;
    const token = createToken(config.secret, "manage", subscriberId);
    try {
      await sendEmail(config, {
        ...renderDigest(items, SITE_URL, `${SITE_URL}/alertes/gestiona?t=${token}`),
        to: items[0].alert.email,
        idempotencyKey: `digest/${subscriberId}/${until}`,
        headers: {
          "List-Unsubscribe": `<${SITE_URL}/api/alertes/baixa?t=${token}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      await markNotified(config, items.map((item) => item.alert.id), until);
      summary.sent++;
    } catch (error) {
      console.error("alert digest failed:", error instanceof Error ? error.message : error);
      if (error instanceof EmailQuotaError) break;
      summary.failed++;
    }
    summary.pending--;
    await new Promise((resolve) => setTimeout(resolve, SEND_INTERVAL_MS));
  }
  return summary;
}
