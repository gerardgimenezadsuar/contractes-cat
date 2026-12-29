import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import { getAlertsConfig } from "@/lib/alerts/config";
import { readToken } from "@/lib/alerts/tokens";

// Depends on the server configuration and on a personal token: never prerender.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirma l'alerta",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmAlertPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const config = getAlertsConfig();
  if (!config) notFound();
  const { t } = await searchParams;
  const valid = readToken(config.secret, "confirm", t) !== null;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <PageHeader title={valid ? "Confirma l'alerta" : "Aquest enllaç ja no és vàlid"} eyebrow="Alertes per correu" className="mb-6" />
      {valid ? (
        <form method="post" action="/api/alertes/confirma">
          <input type="hidden" name="t" value={t} />
          <p className="mb-6 text-gray-700">
            Rebràs com a màxim un correu al dia, i només si hi ha novetats. Et pots donar de baixa quan vulguis.
          </p>
          <button type="submit" className="min-h-11 rounded-md bg-gray-900 px-5 py-2 text-sm font-semibold text-white hover:bg-gray-700">
            Activa l&apos;alerta
          </button>
        </form>
      ) : (
        <p className="text-gray-700">
          Els enllaços de confirmació caduquen al cap de 7 dies. Torna a la pàgina de l&apos;empresa o de l&apos;organisme
          i demana l&apos;alerta de nou.
        </p>
      )}
    </div>
  );
}
