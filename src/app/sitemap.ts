import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/constants";
import { listIndexablePersonNamesPage } from "@/lib/borme";
import { fetchCompanyIdsPage, fetchOrganNamesPage } from "@/lib/api";
import { listSitemapIds, resolveSitemapChunk, URLS_PER_SITEMAP } from "@/lib/sitemap-layout";

// Sitemap chunks change slowly and are ~1.7 MB each, so regenerating them often
// is expensive (cache writes, Turso/Socrata reads). Must be a literal.
export const revalidate = 604800; // 7 days

const STATIC_ROUTES = [
  "",
  "/about",
  "/cli",
  "/assistents",
  "/analisi",
  "/contractes",
  "/empreses",
  "/grups",
  "/connexions",
  "/organismes",
  "/persones",
  "/legal",
] as const;

export async function generateSitemaps(): Promise<Array<{ id: number }>> {
  const ids = await listSitemapIds();
  return ids.map((id) => ({ id }));
}

export default async function sitemap({
  id,
}: {
  // Next 16 passes the sitemap id as a promise.
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const chunk = resolveSitemapChunk(Number(await id));
  if (!chunk) return [];
  const now = new Date();

  if (chunk.kind === "static") {
    return STATIC_ROUTES.map((route) => ({
      url: `${SITE_URL}${route}`,
      lastModified: now,
      changeFrequency: route === "" ? "daily" : "weekly",
      priority: route === "" ? 1 : 0.7,
    }));
  }

  const paths =
    chunk.kind === "persons"
      ? (await listIndexablePersonNamesPage(chunk.offset, URLS_PER_SITEMAP)).map(
          (name) => `/persones/${encodeURIComponent(name)}`
        )
      : chunk.kind === "companies"
        ? (await fetchCompanyIdsPage(chunk.offset, URLS_PER_SITEMAP)).map(
            (companyId) => `/empreses/${encodeURIComponent(companyId)}`
          )
        : (await fetchOrganNamesPage(chunk.offset, URLS_PER_SITEMAP)).map(
            (organName) => `/organismes/${encodeURIComponent(organName)}`
          );

  // No lastModified: we don't know when each entity last changed, and stamping
  // the build time told crawlers that every page was new again each day.
  return paths.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));
}
