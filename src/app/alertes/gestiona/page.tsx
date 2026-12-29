import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import { getAlertsConfig } from "@/lib/alerts/config";
import { listAlerts } from "@/lib/alerts/store";
import { readToken } from "@/lib/alerts/tokens";

// Depends on the server configuration and on a personal token: never prerender.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Les teves alertes",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const BUTTON = "min-h-9 shrink-0 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50";

export default async function ManageAlertsPage({ searchParams }: { searchParams: Promise<{ t?: string; ok?: string }> }) {
  const config = getAlertsConfig();
  if (!config) notFound();
  const { t, ok } = await searchParams;
  const subscriberId = readToken(config.secret, "manage", t);
  if (!subscriberId) notFound();
  const alerts = await listAlerts(config, subscriberId);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PageHeader title="Les teves alertes" eyebrow="Alertes per correu" className="mb-6" />
      {ok && alerts.length > 0 ? (
        <p role="status" className="mb-6 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
          Alerta activada. T&apos;escriurem quan hi hagi novetats.
        </p>
      ) : null}
      {alerts.length === 0 ? (
        <p className="text-gray-700">No tens cap alerta activa i ja no guardem la teva adreça.</p>
      ) : (
        <>
          <ul className="mb-6 divide-y divide-gray-100 rounded-lg border border-gray-200">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <Link
                  href={`/${alert.kind === "empresa" ? "empreses" : "organismes"}/${encodeURIComponent(alert.target_id)}`}
                  prefetch={false}
                  className="min-w-0 break-words text-sm font-medium text-gray-900 hover:underline"
                >
                  {alert.target_name}
                </Link>
                <form method="post" action="/api/alertes/baixa">
                  <input type="hidden" name="t" value={t} />
                  <input type="hidden" name="id" value={alert.id} />
                  <button type="submit" aria-label={`Elimina l'alerta de ${alert.target_name}`} className={BUTTON}>
                    Elimina
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <form method="post" action="/api/alertes/baixa">
            <input type="hidden" name="t" value={t} />
            <button type="submit" className={BUTTON}>
              Dona&apos;m de baixa de tot
            </button>
          </form>
        </>
      )}
    </div>
  );
}
