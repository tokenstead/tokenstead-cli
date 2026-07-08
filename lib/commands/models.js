// `tokenstead models` - list every model with an active per-token API
// offering, cheapest input $/M first (the feed is already sorted that way),
// with the provider count and a link to the per-model pricing page.
//
// Flags: --api URL (override base), --json (raw feed).
import { fetchJson, CATALOG_PATH } from "../api.js";
import { table, formatUsd } from "../format.js";

export async function runModels(flags = {}, fetcher = fetchJson) {
  const data = await fetcher(CATALOG_PATH, { api: flags.api });
  const models = Array.isArray(data?.models) ? data.models : [];

  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  if (models.length === 0) {
    console.log("No priced models in the catalog yet.");
    console.log(`Feed: ${data?.source ?? "tokenstead.ai"} (verified ${data?.verified_at ?? "unknown"})`);
    return;
  }

  const header = ["model", "developer", "in $/M", "providers", "pricing page"];
  const rows = models.map((m) => [
    m.name,
    m.developer ?? "-",
    formatUsd(m.cheapest_api?.input_per_1m ?? 0) + "/M",
    String(m.provider_count ?? 0),
    m.pricing_page ?? "-",
  ]);
  console.log(table(header, rows));
  console.log("");
  console.log(`${models.length} models - verified ${data?.verified_at ?? "unknown"} - ${data?.source ?? "tokenstead.ai"}`);
  console.log("Use `tokenstead cost -m <slug>` for a full provider table + cost estimate.");
}