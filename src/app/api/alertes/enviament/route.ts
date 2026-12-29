import { timingSafeEqual } from "node:crypto";
import { getAlertsConfig } from "@/lib/alerts/config";
import { runAlerts } from "@/lib/alerts/run";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily digest job, called by Vercel Cron (vercel.json) after the open data's
 * morning refresh. `?dry=1` counts what would be sent without sending it.
 */
export async function GET(request: Request) {
  const config = getAlertsConfig();
  if (!config) return Response.json({ disabled: true });
  if (!authorized(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const summary = await runAlerts(config, { dryRun: new URL(request.url).searchParams.get("dry") === "1" });
    console.log("alerts run:", JSON.stringify(summary));
    return Response.json(summary, { status: summary.failed > 0 ? 500 : 200 });
  } catch (error) {
    console.error("alerts run failed:", error);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
