// Token-cost math. Prices in the feeds are USD per 1M tokens; convert a token
// count to its share of 1M and multiply. Every field is guarded so a missing
// price (null in the JSON) contributes zero instead of NaN - the feeds are our
// own DB but we treat each field as untrusted per-field.
//
// price shape (from /models/:slug/pricing.json cheapest_api or a providers[]
// entry): { input_per_1m, output_per_1m, cache_per_1m }
export function costUsd({ inputTokens = 0, outputTokens = 0, cacheTokens = 0 }, price = {}) {
  const per1m = (n) => (typeof n === "number" && Number.isFinite(n) ? n : 0);
  const input = (inputTokens / 1e6) * per1m(price.input_per_1m);
  const output = (outputTokens / 1e6) * per1m(price.output_per_1m);
  const cache = (cacheTokens / 1e6) * per1m(price.cache_per_1m);
  const total = input + output + cache;
  return { input, output, cache, total };
}