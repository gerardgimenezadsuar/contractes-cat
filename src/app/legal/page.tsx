import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, GITHUB_URL, CREATOR_NAME, CREATOR_URL } from "@/config/constants";
import { alertsEnabled } from "@/lib/alerts/config";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = {
  title: "Avís legal i privacitat",
  description:
    "Informació legal, privacitat i ús d'analítica de contractes.cat.",
};

export default function LegalPage() {
  const alerts = alertsEnabled();
  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <PageHeader title="Avís legal i privacitat" eyebrow="El projecte" className="mb-6" />

      <section className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-5">
        <h2 className="text-lg font-semibold text-amber-900 mb-2">Resum curt</h2>
        <p className="text-sm text-amber-900">
          {SITE_NAME} és un projecte independent. No fem perfilat personal ni
          publicitat dirigida. Utilitzem analítica agregada per entendre
          l&apos;ús general del web{alerts ? " i, si actives alertes, la teva adreça de correu per enviar-te-les" : ""}.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Responsable del web</h2>
        <p className="text-gray-700 mb-3">
          Aquest web és un projecte independent i no oficial. El seu objectiu és
          facilitar la transparència sobre la contractació pública a Catalunya a
          partir de dades obertes.
        </p>
        <p className="text-gray-700">
          Responsable del tractament:{" "}
          <a
            href={CREATOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            {CREATOR_NAME}
          </a>
          , com a titular del projecte {SITE_NAME}.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Quines dades tractem</h2>
        <p className="text-gray-700 mb-3">
          {alerts
            ? "No demanem registre. L'única dada identificativa que recollim és l'adreça de correu de qui activa alertes voluntàriament."
            : "No demanem registre, no recollim noms, correus electrònics ni altres dades identificatives mitjançant formularis propis."}
        </p>
        <p className="text-gray-700">
          Tractem únicament dades tècniques mínimes de navegació necessàries per
          operar el servei i mesurar-ne l&apos;ús de forma agregada. Tampoc venem
          dades ni les cedim per a finalitats comercials.
        </p>
      </section>

      {alerts ? (
        <section id="alertes" className="mb-8 scroll-mt-24">
          <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Alertes per correu</h2>
          <p className="text-gray-700 mb-3">
            Si actives una alerta, guardem la teva adreça de correu, les empreses o organismes que segueixes i les dates
            d&apos;alta i de l&apos;últim avís. Ho fem servir només per enviar-te les alertes. La base jurídica és el teu
            consentiment (article 6.1.a RGPD), que dones en confirmar l&apos;enllaç que t&apos;enviem i pots retirar en
            qualsevol moment.
          </p>
          <p className="text-gray-700 mb-3">
            Cada correu porta un enllaç per eliminar una alerta o donar-te de baixa de tot. En fer-ho, esborrem les dades
            de la nostra base de dades immediatament. Les altes que no es confirmen s&apos;esborren al cap de 7 dies.
          </p>
          <p className="text-gray-700">
            Les dades es guarden a Supabase i els correus s&apos;envien amb Resend, que actuen com a encarregats del
            tractament i poden conservar registres tècnics de l&apos;enviament. No cedim ni venem les adreces.
          </p>
        </section>
      ) : null}

      <section id="mcp" className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Servidor MCP per a assistents d&apos;IA
        </h2>
        <p className="text-gray-700 mb-3">
          El servidor MCP (<code>/api/mcp</code>) que fan servir Claude, ChatGPT i altres assistents és només de
          lectura i no demana cap compte. Rep únicament els paràmetres de cada consulta (per exemple, el nom d&apos;una
          empresa o d&apos;una persona a cercar), no el contingut de la conversa, i no té accés a l&apos;historial, la
          memòria ni els fitxers de l&apos;usuari.
        </p>
        <p className="text-gray-700 mb-3">
          Les respostes només contenen dades públiques que ja es mostren al web: contractes publicats al portal de
          transparència de la Generalitat i, per a les empreses, els noms dels seus socis únics, administradors i
          càrrecs tal com apareixen al Butlletí Oficial del Registre Mercantil (BORME), amb les dates dels
          nomenaments. No retornen cap altra dada personal.
        </p>
        <p className="text-gray-700">
          No guardem aquestes consultes en cap base de dades. Com qualsevol petició web, poden quedar en els registres
          tècnics de l&apos;allotjament (Vercel) durant el període de retenció habitual, per a seguretat i prevenció
          d&apos;abús, i no es cedeixen a tercers. Per saber quines eines es fan servir, cada crida compta com un
          esdeveniment anònim a Vercel Web Analytics amb només el nom de l&apos;eina, si ha funcionat i el tipus de
          client (per exemple, Claude o ChatGPT), mai els paràmetres de la consulta.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Finalitats i base jurídica
        </h2>
        <p className="text-gray-700 mb-3">
          Finalitats del tractament:
        </p>
        <ul className="list-disc list-inside text-gray-700 space-y-1 mb-3">
          <li>Operació tècnica, seguretat i prevenció d&apos;abús.</li>
          <li>Mesura agregada d&apos;ús i rendiment per millorar el servei.</li>
        </ul>
        <p className="text-gray-700 mb-3">
          Base jurídica principal: interès legítim del responsable (article
          6.1.f RGPD) per mantenir, assegurar i millorar el servei.
        </p>
        <p className="text-gray-700">
          En matèria de cookies/tecnologies similars, apliquem criteri estricte
          de minimització i transparència conforme la LSSI i la Guia de cookies
          de l&apos;AEPD.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Analítica d&apos;ús (Vercel Analytics)
        </h2>
        <p className="text-gray-700 mb-3">
          Utilitzem Vercel Analytics per obtenir mètriques agregades d&apos;ús
          (per exemple, visites de pàgina i rendiment general), amb finalitat
          exclusivament estadística i de millora tècnica del servei.
        </p>
        <p className="text-gray-700 mb-3">
          Segons la configuració actual del projecte, no fem perfilat d&apos;usuari
          ni intentem identificar persones de manera individual.
        </p>
        <p className="text-gray-700">
          Si en el futur s&apos;afegeixen tecnologies de seguiment que exigeixin
          consentiment previ, s&apos;implementarà el mecanisme corresponent abans
          d&apos;activar-les.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Encarregats del tractament i transferències internacionals
        </h2>
        <p className="text-gray-700 mb-3">
          El servei pot utilitzar proveïdors tècnics (encarregats del
          tractament), incloent Vercel per hosting i analítica.
        </p>
        <p className="text-gray-700 mb-3">
          Quan correspongui, les transferències internacionals de dades es
          basaran en garanties adequades previstes al RGPD (com clàusules
          contractuals tipus) segons la documentació del proveïdor.
        </p>
        <a
          href="https://vercel.com/legal/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          Política de privacitat de Vercel
        </a>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Conservació de dades
        </h2>
        <p className="text-gray-700">
          Conservem les dades tècniques durant el temps necessari per operar i
          protegir el servei, i les dades analítiques en format agregat mentre
          siguin útils per seguiment d&apos;ús i millora del producte.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">
          Drets de les persones usuàries
        </h2>
        <p className="text-gray-700 mb-3">
          Pots exercir, quan sigui aplicable, els drets d&apos;accés,
          rectificació, supressió, oposició, limitació i portabilitat.
        </p>
        <p className="text-gray-700">
          També tens dret a presentar reclamació davant l&apos;autoritat de
          control competent (AEPD).
        </p>
      </section>

      <section id="condicions" className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Condicions d&apos;ús</h2>
        <p className="text-gray-700 mb-3">
          L&apos;ús del web, de l&apos;API, de la CLI i del servidor MCP és gratuït i no requereix registre. Les dades
          provenen de fonts oficials obertes i es mostren tal com s&apos;han publicat, amb els tractaments descrits a la
          metodologia; poden contenir errors o estar desactualitzades, i no tenen valor oficial. Comprova les dades
          importants a la font original abans de prendre decisions.
        </p>
        <p className="text-gray-700 mb-3">
          Pots reutilitzar la informació citant {SITE_NAME} i la font original. No està permès fer un ús abusiu del
          servei (per exemple, descàrregues massives que en degradin el funcionament); podem limitar l&apos;accés a
          clients que ho facin.
        </p>
        <p className="text-gray-700">
          El servei s&apos;ofereix sense garanties i es pot modificar o interrompre en qualsevol moment. El responsable
          no respon dels danys derivats de l&apos;ús de les dades, en la mesura que ho permeti la llei.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Canvis en aquesta política</h2>
        <p className="text-gray-700">
          Aquesta pàgina es revisarà si canvia el funcionament del web, els
          proveïdors o la normativa aplicable. Data d&apos;última actualització:
          9 de novembre de 2026.
        </p>
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold text-gray-900 mb-3">Contacte i incidències</h2>
        <p className="text-gray-700 mb-3">
          Si detectes algun problema legal o de privacitat, obre una issue a{" "}
          <a
            href={`${GITHUB_URL}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            GitHub
          </a>
          .
        </p>
        <p className="text-gray-700">
          Pots ampliar context sobre el projecte a{" "}
          <Link href="/about" className="text-accent hover:underline">
            la pàgina Sobre
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
