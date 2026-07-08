// `tokenstead project --loc <n> [--task TEXT] -m <slug>` - estimate the token
// budget and API cost of a codegen project: input tokens = the task prompt,
// output tokens = generated code (loc * CODE_TOKENS_PER_LOC), priced against
// the model's cheapest per-token provider.
//
// The heuristics are documented and printed in the output so the estimate is
// auditable, not a black box. See lib/project.js for the constants.
//
// Flags:
//   --loc <n>            lines of code to generate (required)
//   --task <text>        task description; its length drives the prompt tokens
//   -m, --model <slug>   required - model slug from `tokenstead models`
//   --api URL            override base
//   --json               machine-readable result
import { fetchJson, modelPricingPath } from "../api.js";
import { costUsd } from "../cost.js";
import { estimateProjectTokens, CODE_TOKENS_PER_LOC, CHARS_PER_TOKEN } from "../project.js";
import { table, formatUsd, formatTokens } from "../format.js";

function num(flags, key) {
  if (flags[key] === undefined || flags[key] === true) return 0;
  const n = Number(flags[key]);
  return Number.isFinite(n) ? n : 0;
}

export async function runProject(flags = {}, fetcher = fetchJson) {
  const slug = flags.m || flags.model;
  const loc = num(flags, "loc");
  if (!slug) {
    throw new Error("Missing required -m/--model <slug>. Run `tokenstead models` to list slugs.");
  }
  if (!loc) {
    throw new Error("Missing required --loc <n> (lines of code to generate).");
  }

  const data = await fetcher(modelPricingPath(slug), { api: flags.api });
  const price = data.cheapest_api;
  if (!price) {
    throw new Error(
      `No per-token API pricing for ${data.model?.slug ?? "this model"} yet. See ${data.model?.page_url ?? "the pricing page"}.`
    );
  }

  const est = estimateProjectTokens({ loc, task: flags.task });
  const cost = costUsd(
    { inputTokens: est.inputTokens, outputTokens: est.outputTokens },
    price
  );

  if (flags.json) {
    console.log(JSON.stringify({
      model: data.model,
      priced_via: { provider: price.provider, source: "cheapest" },
      estimate: {
        loc: est.loc,
        task_chars: String(flags.task ?? "").length,
        code_tokens_per_loc: CODE_TOKENS_PER_LOC,
        chars_per_token: CHARS_PER_TOKEN,
        input_tokens: est.inputTokens,
        output_tokens: est.outputTokens,
      },
      cost_usd: cost,
      pricing_page: data.model?.page_url ?? null,
      verified_at: data.verified_at ?? null,
    }, null, 2));
    return;
  }

  console.log(`${data.model?.name ?? slug}  (${data.model?.developer ?? "?"})`);
  console.log(`Priced via ${price.provider} (cheapest) - verified ${data.verified_at ?? "unknown"}`);
  console.log("");
  console.log("Token estimate:");
  console.log(table(
    ["component", "tokens", "basis"],
    [
      ["prompt (input)", formatTokens(est.inputTokens), `${String(flags.task ?? "").length} task chars / ${CHARS_PER_TOKEN} + floor ${est.instructionFloor}`],
      ["code (output)", formatTokens(est.outputTokens), `${est.loc} LOC x ${CODE_TOKENS_PER_LOC} tok/LOC`],
    ]
  ));
  console.log("");
  console.log(table(
    ["", "tokens", "$/M", "subtotal"],
    [
      ["input", formatTokens(est.inputTokens), formatUsd(price.input_per_1m ?? 0) + "/M", formatUsd(cost.input)],
      ["output", formatTokens(est.outputTokens), formatUsd(price.output_per_1m ?? 0) + "/M", formatUsd(cost.output)],
    ]
  ));
  console.log("");
  console.log(`Total: ${formatUsd(cost.total)}`);
  console.log(`Pricing page: ${data.model?.page_url ?? "-"}`);
  console.log("Heuristics are approximate - size a real prompt with `tokenstead cost` for an exact quote.");
}