// Thin HTTP client for the tokenstead.ai public JSON feeds. Uses the global
// fetch (Node >= 18) with an AbortController timeout so a hung request can
// never wedge the CLI. The base URL can be overridden with --api or
// TOKENSTEAD_API for dev/test; production default is the live site.
//
// fetchJson is the only function that touches the network. Command modules
// accept an injectable `fetcher` (defaulting to fetchJson) so tests pass a
// stub instead of hitting the real site.

export const DEFAULT_API = "https://tokenstead.ai";

export function baseUrl(opts = {}) {
  return opts.api || process.env.TOKENSTEAD_API || DEFAULT_API;
}

export async function fetchJson(path, opts = {}) {
  const base = baseUrl(opts).replace(/\/$/, "");
  const url = base + path;
  const timeoutMs = opts.timeoutMs ?? 12000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs}ms: ${url}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Path helpers keep the URL shapes in one place, matching the Rails routes:
//   get "/pricing", to: "ai_models#pricing_index"   (catalog feed)
//   get "/models/:slug/pricing", to: "ai_models#pricing"  (per-model)
export const CATALOG_PATH = "/pricing.json";
export function modelPricingPath(slug) {
  return `/models/${encodeURIComponent(slug)}/pricing.json`;
}