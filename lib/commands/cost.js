// `tokenstead cost -m <slug>` - fetch a model's full pricing JSON, pick the
// provider to price against (cheapest by default, or --provider NAME), and
// compute the USD cost of a given input/output/cache token mix.
//
// Flags:
//   -m, --model <slug>   required - model slug from `tokenstead models`
//   --in <n>             input tokens (default 0)
//   --out <n>            output tokens (default 0)
//   --cache <n>          cached-prompt tokens (default 0)
//   --provider <name>    price against a named provider instead of cheapest
//   --api URL            override base
//   --json               machine-readable result
import { fetchJson, modelPricingPath } from "../api.js";
import { costUsd } from "../cost.js";
import { table, formatUsd, formatTokens } from "../format.js";

function num(flags, key) {
  if (flags[key] === undefined || flags[key] === true) return 0;
  const n = Number(flags[key]);
  return Number.isFinite(n) ? n : 0;
}

// Choose the price row to compute against. --provider names a provider; absent
// that, fall back to cheapest_api (the feed's precomputed cheapest by input).
// Returns { price, provider, source } where source is "cheapest" | "provider".
function pickPrice(data, flags) {
  const named = flags.provider;
  if (named) {
    const match = (data.providers || []).find(
      (p) => String(p.provider).toLowerCase() === String(named).toLowerCase()
    );
    if (!match) {
      const available = (data.providers || []).map((p) => p.provider).join(", ");
      throw new Error(
        `No provider named "${named}" for ${data.model?.slug ?? "this model"}. Available: ${available || "(none)"}`
      );
    }
    return { price: match, provider: match.provider, source: "provider" };
  }
  const cheapest = data.cheapest_api;
  if (!cheapest) {
    throw new Error(
      `No per-token API pricing for ${data.model?.slug ?? "this model"} yet. See ${data.model?.page_url ?? "the pricing page"}.`
    );
  }
  return { price: cheapest, provider: cheapest.provider, source: "cheapest" };
}

export async function runCost(flags = {}, fetcher = fetchJson) {
  const slug = flags.m || flags.model;
  if (!slug) {
    throw new Error("Missing required -m/--model <slug>. Run `tokenstead models` to list slugs.");
  }

  const data = await fetcher(modelPricingPath(slug), { api: flags.api });
  const { price, provider, source } = pickPrice(data, flags);

  const inputTokens = num(flags, "in");
  const outputTokens = num(flags, "out");
  const cacheTokens = num(flags, "cache");
  const cost = costUsd({ inputTokens, outputTokens, cacheTokens }, price);

  if (flags.json) {
    console.log(JSON.stringify({
      model: data.model,
      priced_via: { provider, source },
      price_per_1m: {
        input: price.input_per_1m ?? null,
        output: price.output_per_1m ?? null,
        cache: price.cache_per_1m ?? null,
      },
      tokens: { input: inputTokens, output: outputTokens, cache: cacheTokens },
      cost_usd: cost,
      pricing_page: data.model?.page_url ?? null,
      estimator_url: data.model?.estimator_url ?? null,
      verified_at: data.verified_at ?? null,
      any_stale: data.any_stale ?? false,
    }, null, 2));
    return;
  }

  console.log(`${data.model?.name ?? slug}  (${data.model?.developer ?? "?"})`);
  console.log(`Priced via ${provider} (${source}) - verified ${data.verified_at ?? "unknown"}${data.any_stale ? " [some prices may be stale]" : ""}`);
  console.log("");
  console.log(table(
    ["", "tokens", "$/M", "subtotal"],
    [
      ["input", formatTokens(inputTokens), formatUsd(price.input_per_1m ?? 0) + "/M", formatUsd(cost.input)],
      ["cache", formatTokens(cacheTokens), formatUsd(price.cache_per_1m ?? 0) + "/M", formatUsd(cost.cache)],
      ["output", formatTokens(outputTokens), formatUsd(price.output_per_1m ?? 0) + "/M", formatUsd(cost.output)],
    ]
  ));
  console.log("");
  console.log(`Total: ${formatUsd(cost.total)}`);
  console.log(`Pricing page: ${data.model?.page_url ?? "-"}`);
  console.log(`Estimator:    ${data.model?.estimator_url ?? "-"}`);
}