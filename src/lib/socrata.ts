import { REVALIDATE_SECONDS } from "@/config/constants";

const SOCRATA_APP_TOKEN = process.env.SOCRATA_APP_TOKEN;
// Test hook: when set (e.g. http://127.0.0.1:4545), every Socrata request is
// sent to this origin instead of the real open-data host, keeping the path and
// query intact. Used by the mock server under tests/mock-socrata.
const SOCRATA_ORIGIN_OVERRIDE = process.env.SOCRATA_ORIGIN_OVERRIDE;
const MAX_ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 20_000;
const RETRY_DELAYS_MS = [300, 1000];

class NonRetryableError extends Error {}

/**
 * How long Next.js keeps the response in its data cache (seconds).
 * `false` skips that cache: use it for queries about a single entity. The ISR
 * page or CDN response that shows them is already cached, so storing each query
 * as well only adds cache writes that are almost never read.
 */
export type QueryRevalidate = number | false;

/**
 * Fetches a Socrata resource and parses its JSON body. Network errors,
 * timeouts, 429/5xx responses and truncated bodies are retried with backoff;
 * other 4xx responses (bad queries) fail immediately.
 */
// Identical queries issued while one is already running share its promise
// (e.g. a search list and its count read the same candidate set). Entries are
// removed as soon as the request settles, so this never serves stale data.
const inFlight = new Map<string, Promise<unknown>>();

export function socrataFetch<T>(
  baseUrl: string,
  params: Record<string, string>,
  label = "Socrata",
  revalidate: QueryRevalidate = REVALIDATE_SECONDS
): Promise<T[]> {
  const key = `${revalidate}:${baseUrl}?${new URLSearchParams(params).toString()}`;
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T[]>;
  const request = fetchWithRetries<T>(baseUrl, params, label, revalidate).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, request);
  return request;
}

async function fetchWithRetries<T>(
  baseUrl: string,
  params: Record<string, string>,
  label: string,
  revalidate: QueryRevalidate
): Promise<T[]> {
  const url = new URL(baseUrl);
  if (SOCRATA_ORIGIN_OVERRIDE) {
    const override = new URL(SOCRATA_ORIGIN_OVERRIDE);
    url.protocol = override.protocol;
    url.host = override.host;
  }
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const headers: Record<string, string> = {};
  if (SOCRATA_APP_TOKEN) headers["X-App-Token"] = SOCRATA_APP_TOKEN;

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url.toString(), {
        headers,
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        // Not `cache: "no-store"`: that would make the calling ISR page dynamic.
        // With no option at all, the fetch is simply not stored.
        ...(revalidate === false ? {} : { next: { revalidate } }),
      });

      if (!res.ok) {
        const text = await res.text();
        console.error(`${label} API error:`, res.status, text);
        const message = `${label} API error: ${res.status}`;
        if (res.status !== 429 && res.status < 500) throw new NonRetryableError(message);
        throw new Error(message);
      }

      // Read as text first so a truncated/empty body yields a clear error
      // instead of an opaque "Unexpected end of JSON input".
      const text = await res.text();
      try {
        return JSON.parse(text) as T[];
      } catch {
        throw new Error(`${label} API returned invalid JSON (${text.length} bytes)`);
      }
    } catch (error) {
      if (error instanceof NonRetryableError || attempt >= MAX_ATTEMPTS) throw error;
      console.warn(`${label} fetch failed (attempt ${attempt}), retrying:`, error);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt - 1]));
    }
  }
}

/**
 * Resolves to `fallback` when a non-essential section fails, so one flaky
 * upstream query doesn't take down the whole page.
 */
export async function withFallback<T>(
  promise: Promise<T>,
  fallback: T,
  label: string
): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    console.error(`${label} failed, rendering without it:`, error);
    return fallback;
  }
}
