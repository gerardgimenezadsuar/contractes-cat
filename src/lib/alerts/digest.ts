import { formatCurrency, getPublicationUrl, parseAmount } from "../utils.ts";

/**
 * Pure logic of the alert emails: which publications are new for each alert
 * and how the messages look. No network, so it is covered by unit tests.
 */

export type AlertKind = "empresa" | "organisme";

export interface DueAlert {
  id: string;
  subscriber_id: string;
  email: string;
  kind: AlertKind;
  target_id: string;
  target_name: string;
  /** Local time without zone, like the open data's own dates. */
  notified_until: string;
}

export interface PublicationRow {
  id_intern?: string;
  fase_publicacio?: string;
  nom_organ?: string;
  identificacio_adjudicatari?: string;
  denominacio_adjudicatari?: string;
  denominacio?: string;
  objecte_contracte?: string;
  import_adjudicacio_amb_iva?: string;
  pressupost_licitacio_amb_1?: string;
  pressupost_licitacio_amb?: string;
  termini_presentacio_ofertes?: string;
  data_publicacio_anunci?: string;
  data_publicacio_adjudicacio?: string;
  data_publicacio_contracte?: string;
  data_publicacio_formalitzacio?: string;
  enllac_publicacio?: { url: string } | string;
}

export interface AlertNews {
  alert: DueAlert;
  awards: PublicationRow[];
  tenders: PublicationRow[];
}

/** Items listed per section; bodies sometimes publish thousands of small contracts at once. */
export const MAX_ITEMS = 10;

const TENDER_PHASE = "Anunci de licitació";

/**
 * When the award was first made public. The same contract is published again
 * when it is formalised and executed, but keeps this date, so it alerts once.
 */
export function awardPublishedAt(row: PublicationRow): string | null {
  if (!row.identificacio_adjudicatari) return null; // lots without a winner
  return row.data_publicacio_adjudicacio || row.data_publicacio_contracte || row.data_publicacio_formalitzacio || null;
}

/** Local time in Catalonia as the open data writes it (no zone). */
export function catalanLocalTime(date: Date): string {
  return `${date.toLocaleString("sv-SE", { timeZone: "Europe/Madrid" }).replace(" ", "T")}.000`;
}

/** Lots of one tender are separate rows with the same publication link. */
function onePerPublication(rows: PublicationRow[]): PublicationRow[] {
  const seen = new Map<string, PublicationRow>();
  for (const row of rows) {
    const key = getPublicationUrl(row.enllac_publicacio) || row.id_intern || JSON.stringify(row);
    if (!seen.has(key)) seen.set(key, row);
  }
  return [...seen.values()];
}

/** New publications for each alert: after what was already notified, up to `until`. */
export function selectNews(alerts: DueAlert[], rows: PublicationRow[], until: string): AlertNews[] {
  const byTarget = new Map<string, PublicationRow[]>();
  const add = (key: string, row: PublicationRow) => {
    const list = byTarget.get(key);
    if (list) list.push(row);
    else byTarget.set(key, [row]);
  };
  for (const row of rows) {
    if (row.nom_organ) add(`organisme:${row.nom_organ}`, row);
    if (row.identificacio_adjudicatari) add(`empresa:${row.identificacio_adjudicatari}`, row);
  }

  return alerts.map((alert) => {
    const isNew = (at: string | null | undefined) => Boolean(at && at > alert.notified_until && at <= until);
    const candidates = byTarget.get(`${alert.kind}:${alert.target_id}`) ?? [];
    const awards = candidates
      .filter((row) => isNew(awardPublishedAt(row)))
      .sort((a, b) => parseAmount(b.import_adjudicacio_amb_iva) - parseAmount(a.import_adjudicacio_amb_iva));
    const tenders =
      alert.kind === "organisme"
        ? onePerPublication(
            candidates.filter(
              (row) =>
                row.fase_publicacio === TENDER_PHASE &&
                isNew(row.data_publicacio_anunci) &&
                // Already closed: nothing the reader can act on.
                (!row.termini_presentacio_ofertes || row.termini_presentacio_ofertes > until)
            )
          ).sort((a, b) =>
            (a.termini_presentacio_ofertes ?? "9999").localeCompare(b.termini_presentacio_ofertes ?? "9999")
          )
        : [];
    return { alert, awards, tenders };
  });
}

export interface Email {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function count(n: number, one: string, many: string): string {
  return `${new Intl.NumberFormat("ca-ES").format(n)} ${n === 1 ? one : many}`;
}

/** "2027-01-15T14:00:00.000" -> "15/01/2027 14:00", with no time zone conversion. */
function formatDeadline(value: string): string {
  const [date, time = ""] = value.split("T");
  return `${date.split("-").reverse().join("/")} ${time.slice(0, 5)}`.trim();
}

export function targetUrl(siteUrl: string, kind: AlertKind, targetId: string): string {
  const section = kind === "empresa" ? "empreses" : "organismes";
  return `${siteUrl}/${section}/${encodeURIComponent(targetId)}?utm_source=alertes&utm_medium=email`;
}

interface Line {
  title: string;
  detail: string;
  url: string;
}

function awardLine(row: PublicationRow, kind: AlertKind, fallbackUrl: string): Line {
  const amount = parseAmount(row.import_adjudicacio_amb_iva);
  const other = kind === "empresa" ? row.nom_organ : row.denominacio_adjudicatari?.split("||")[0];
  return {
    title: truncate(row.denominacio || row.objecte_contracte || "Contracte", 140),
    detail: [amount > 0 ? `${formatCurrency(amount)} (IVA inclòs)` : null, other].filter(Boolean).join(" · "),
    url: getPublicationUrl(row.enllac_publicacio) || fallbackUrl,
  };
}

function tenderLine(row: PublicationRow, fallbackUrl: string): Line {
  const budget = parseAmount(row.pressupost_licitacio_amb_1 || row.pressupost_licitacio_amb);
  return {
    title: truncate(row.denominacio || row.objecte_contracte || "Licitació", 140),
    detail: [
      budget > 0 ? `Pressupost: ${formatCurrency(budget)} (IVA inclòs)` : null,
      row.termini_presentacio_ofertes ? `Ofertes fins al ${formatDeadline(row.termini_presentacio_ofertes)}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    url: getPublicationUrl(row.enllac_publicacio) || fallbackUrl,
  };
}

function layout(body: string, footer: string): string {
  return `<!doctype html><html lang="ca"><body style="margin:0;background:#f9fafb;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px">
<p style="margin:0 0 16px;font-weight:600">contractes.cat</p>
${body}
</div>
<div style="max-width:600px;margin:16px auto 0;font-size:12px;line-height:18px;color:#6b7280">${footer}</div>
</body></html>`;
}

const LINK = "color:#1d4ed8";
const INDEPENDENT = "contractes.cat és un projecte independent, no una web oficial. Dades: Transparència Catalunya.";

export function renderDigest(news: AlertNews[], siteUrl: string, manageUrl: string): Email {
  const withNews = news.filter((n) => n.awards.length + n.tenders.length > 0);
  const total = withNews.reduce((sum, n) => sum + n.awards.length + n.tenders.length, 0);
  const subject =
    withNews.length === 1
      ? `${truncate(withNews[0].alert.target_name, 60)}: ${count(total, "novetat", "novetats")}`
      : `${count(total, "novetat", "novetats")} en ${withNews.length} alertes`;

  const html: string[] = [];
  const text: string[] = [];
  for (const { alert, awards, tenders } of withNews) {
    const pageUrl = targetUrl(siteUrl, alert.kind, alert.target_id);
    html.push(
      `<h2 style="margin:24px 0 8px;font-size:18px"><a href="${escapeHtml(pageUrl)}" style="color:#111827">${escapeHtml(alert.target_name)}</a></h2>`
    );
    text.push(alert.target_name.toUpperCase(), pageUrl, "");
    const sections = [
      { heading: count(tenders.length, "licitació oberta nova", "licitacions obertes noves"), rows: tenders.map((r) => tenderLine(r, pageUrl)) },
      { heading: count(awards.length, "contracte adjudicat nou", "contractes adjudicats nous"), rows: awards.map((r) => awardLine(r, alert.kind, pageUrl)) },
    ];
    for (const { heading, rows } of sections) {
      if (rows.length === 0) continue;
      html.push(`<p style="margin:16px 0 4px;font-size:14px;font-weight:600">${heading}</p>`);
      text.push(heading);
      for (const line of rows.slice(0, MAX_ITEMS)) {
        html.push(
          `<p style="margin:0;padding:8px 0;border-top:1px solid #f3f4f6;font-size:14px;line-height:20px"><a href="${escapeHtml(line.url)}" style="${LINK}">${escapeHtml(line.title)}</a><br><span style="color:#4b5563">${escapeHtml(line.detail)}</span></p>`
        );
        text.push(`- ${line.title}`, `  ${line.detail}`, `  ${line.url}`);
      }
      if (rows.length > MAX_ITEMS) {
        const more = `I ${count(rows.length - MAX_ITEMS, "altre", "altres")} més a contractes.cat`;
        html.push(`<p style="margin:8px 0 0;font-size:14px"><a href="${escapeHtml(pageUrl)}" style="${LINK}">${more}</a></p>`);
        text.push(`${more}: ${pageUrl}`);
      }
      text.push("");
    }
  }

  const why = "Reps aquest correu perquè vas activar alertes a contractes.cat.";
  return {
    subject,
    html: layout(
      html.join("\n"),
      `${why} <a href="${escapeHtml(manageUrl)}" style="color:#6b7280">Gestiona les alertes o dona't de baixa</a>.<br>${INDEPENDENT}`
    ),
    text: [...text, why, `Gestiona les alertes o dona't de baixa: ${manageUrl}`, INDEPENDENT].join("\n"),
  };
}

export function renderConfirmation(kind: AlertKind, targetName: string, confirmUrl: string): Email {
  const what =
    kind === "empresa"
      ? `quan es publiquin contractes adjudicats a ${targetName}`
      : `quan ${targetName} publiqui licitacions o adjudicacions`;
  const ignore = "Si no ho has demanat tu, ignora aquest missatge: no rebràs res més i esborrarem l'adreça en 7 dies.";
  return {
    subject: `Confirma l'alerta: ${truncate(targetName, 60)}`,
    html: layout(
      `<p style="font-size:16px;line-height:24px">Has demanat rebre un correu ${escapeHtml(what)}.</p>
<p style="margin:24px 0"><a href="${escapeHtml(confirmUrl)}" style="background:#111827;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">Confirma l'alerta</a></p>
<p style="font-size:14px;color:#4b5563">Com a màxim un correu al dia, i només si hi ha novetats.</p>`,
      `${ignore}<br>${INDEPENDENT}`
    ),
    text: `Has demanat rebre un correu ${what}.\n\nConfirma l'alerta: ${confirmUrl}\n\nCom a màxim un correu al dia, i només si hi ha novetats.\n\n${ignore}\n${INDEPENDENT}`,
  };
}
