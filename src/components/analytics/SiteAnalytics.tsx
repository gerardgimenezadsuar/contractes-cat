"use client";

import { Analytics } from "@vercel/analytics/next";

/** Alert links carry a personal token in the URL, so those pages are never measured. */
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => (new URL(event.url).pathname.startsWith("/alertes") ? null : event)} />;
}
