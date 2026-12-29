export const SOCRATA_BASE_URL =
  "https://analisi.transparenciacatalunya.cat/resource/ybgg-dgi6.json";

export const SOCRATA_DATASET_URL =
  "https://analisi.transparenciacatalunya.cat/Sector-P-blic/Contractaci-del-sector-p-blic-de-la-Generalitat-d/ybgg-dgi6";

export const CLEAN_AMOUNT_FILTER =
  "import_adjudicacio_amb_iva not like '%||%'";

export const CLEAN_AMOUNT_SENSE_FILTER =
  "import_adjudicacio_sense not like '%||%'";

// 3 days. Crawlers hit far more pages than people; every stale hit regenerates the
// page and rewrites its Socrata queries (ISR writes were the top Vercel cost, Nov 2026).
export const REVALIDATE_SECONDS = 259200;
// 7 days, for entity pages and sitemaps. A page is cached for the shortest time
// among its own `revalidate` and those of its cached queries, so every cached
// query such a page runs must ask for this too, or the page falls back to 3 days.
export const ENTITY_REVALIDATE_SECONDS = 604800;
export const API_ROUTE_S_MAXAGE_SECONDS = 21600; // 6 hours CDN cache
export const API_ROUTE_STALE_WHILE_REVALIDATE_SECONDS = 86400; // 24 hours

export const DEFAULT_PAGE_SIZE = 50;

export const MINOR_CONTRACT_THRESHOLD = 15000;

export const CONTRACT_TYPES = [
  "Serveis",
  "Subministraments",
  "Obres",
  "Concessió de serveis",
  "Administratiu especial",
  "Altra legislació sectorial",
  "Privat d'Administració Pública",
  "Contracte de serveis especials (annex IV)",
  "Concessió d'obres",
  "Concessió de serveis especials (annex IV)",
] as const;

export const PROCEDURE_TYPES = [
  "Contracte menor",
  "Obert",
  "Obert simplificat abreujat",
  "Obert Simplificat",
  "Obert simplificat",
  "Negociat sense publicitat",
  "Restringit",
  "Tramitació amb mesures de gestió eficient",
  "Altres procediments segons instruccions internes",
  "Concurs de projectes",
  "Licitació amb negociació",
  "Adjudicacions directes no menors",
  "Negociat amb publicitat",
  "Diàleg competitiu",
  "Associació per a la innovació",
] as const;

// CPV (Common Procurement Vocabulary) 2-digit division names in Catalan
export const CPV_DIVISIONS: Record<string, string> = {
  "03": "Productes agrícoles i ramaders",
  "09": "Productes petrolífers i energia",
  "14": "Productes de mineria",
  "15": "Aliments i begudes",
  "16": "Maquinària agrícola",
  "18": "Roba i calçat",
  "19": "Cuir i tèxtils",
  "22": "Impresos i productes relacionats",
  "24": "Productes químics",
  "30": "Maquinària d'oficina i informàtica",
  "31": "Maquinària elèctrica",
  "32": "Equips de telecomunicacions",
  "33": "Equipament mèdic i farmacèutic",
  "34": "Equips de transport",
  "35": "Equips de seguretat i defensa",
  "37": "Instruments musicals i esportius",
  "38": "Equips de laboratori i precisió",
  "39": "Mobiliari i equipament",
  "42": "Maquinària industrial",
  "43": "Maquinària de mineria",
  "44": "Materials de construcció",
  "45": "Obres de construcció",
  "48": "Paquets de programari",
  "50": "Serveis de reparació i manteniment",
  "51": "Serveis d'instal·lació",
  "55": "Serveis d'hostaleria i restauració",
  "60": "Serveis de transport",
  "63": "Serveis auxiliars de transport",
  "64": "Serveis postals i telecomunicacions",
  "65": "Serveis públics (aigua, energia)",
  "66": "Serveis financers i d'assegurances",
  "70": "Serveis immobiliaris",
  "71": "Serveis d'arquitectura i enginyeria",
  "72": "Serveis informàtics (TI)",
  "73": "Serveis d'investigació (R+D)",
  "75": "Serveis d'administració pública",
  "76": "Serveis del sector petroler",
  "77": "Serveis agrícoles i forestals",
  "79": "Serveis empresarials i de consultoria",
  "80": "Serveis d'ensenyament i formació",
  "85": "Serveis sanitaris i socials",
  "90": "Aigües residuals, residus i neteja",
  "92": "Serveis recreatius i culturals",
  "98": "Altres serveis comunitaris",
};

export const SITE_NAME = "contractes.cat";
export const SITE_DESCRIPTION =
  "Contractació pública a Catalunya: cercador de contractes públics i anàlisi d'adjudicacions per empreses, organismes i persones.";
export const SITE_URL = "https://www.contractes.cat";
export const GITHUB_URL = "https://github.com/gerardgimenezadsuar/contractes-cat";
export const CREATOR_NAME = "Ciència de Dades";
export const CREATOR_URL = "https://cienciadedades.cat";

// Search index (Supabase Postgres). The publishable key is safe to ship: the
// tables only allow SELECT through row level security. Override with env vars
// or set SEARCH_INDEX_DISABLED=1 to force the Socrata-only search path.
export const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://igugctxdpetsmewmacpm.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_vg-CwwS-mGJuTSudeyVtdw_CQsm15du";

/** Cache-busting version for favicon, PWA and home-screen icons (2 = Nov 2026 linked-dots logo). */
export const ICON_VERSION = 2;

// Listing in the Claude connectors directory: opens Claude's own "Connect" screen.
export const CLAUDE_CONNECTOR_URL = "https://claude.ai/directory/contractes-cat";

// Official listing in the ChatGPT plugin directory (approved Nov 2026).
export const CHATGPT_PLUGIN_URL = "https://chatgpt.com/plugins/plugin_asdk_app_6af201c53e148191a9b6fa95f1c37a31";
