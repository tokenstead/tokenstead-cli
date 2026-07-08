// Command dispatch, extracted from the bin so the help/no-args/unknown paths
// and their exit codes are unit-testable without spawning a process.
// `dispatch` returns 0 on success and 1 on an unknown command; a thrown error
// (missing flag, unknown provider, HTTP error) propagates to the caller, which
// the bin converts into a non-zero exit. `out` is injectable so tests can
// capture output without spying on the real console.
import { runModels } from "./commands/models.js";
import { runCost } from "./commands/cost.js";
import { runProject } from "./commands/project.js";
import { runBenchmark } from "./commands/benchmark.js";

export const HELP = `tokenstead - companion CLI for tokenstead.ai

Reads the public JSON feeds at tokenstead.ai/pricing.json and
tokenstead.ai/models/<slug>/pricing.json. No API key required.

Usage:
  tokenstead models [--api URL] [--json]
    List every model with per-token API pricing, cheapest first.

  tokenstead cost -m <slug> [--in N] [--out N] [--cache N] [--provider NAME] [--json]
    Price a token mix against one model's providers (cheapest by default).

  tokenstead project --loc N [--task TEXT] -m <slug> [--json]
    Estimate the token budget and API cost of a codegen project.

  tokenstead benchmark [--tag <ollama_tag>] [--tps N] [--memory-used GB] ...
    Walk through measuring tok/s with ollama and open a pre-filled deep-link
    to /benchmarks/new so the number lands as a real community-verified row.

Flags:
  -m, --model <slug>   model slug (see \`tokenstead models\`)
  --tag <ollama_tag>   ollama model tag for \`benchmark\` (e.g. qwen3.6:35b-a3b-q4_K_M)
  --api URL            override the base host (default https://tokenstead.ai)
  --json               emit machine-readable JSON instead of tables
  --in/--out/--cache N  token counts for \`cost\`
  --loc N              lines of code to generate for \`project\`
  --task TEXT          task description for \`project\` (drives prompt tokens)
  --provider NAME      price against a named provider for \`cost\`
  --tps N              measured tok/s for \`benchmark\` (bypasses the prompt)
  --memory-used GB     memory ollama reported for \`benchmark\`
  --chip <name>        chip name for \`benchmark\` notes (e.g. "M4 Pro")
  --no-open            print the deep-link without opening a browser

Env:
  TOKENSTEAD_API       same as --api

Examples:
  tokenstead models
  tokenstead cost -m llama-3-1-8b-instruct --in 12000 --out 3000
  tokenstead cost -m glm-5-2 --in 1_000_000 --out 200000 --provider openrouter
  tokenstead project --loc 1500 --task "REST API with auth and tests" -m qwen3-235b-a22b
  tokenstead benchmark --tag qwen3.6:35b-a3b-q4_K_M

Data is synced from OpenRouter and verified regularly, but always confirm
current pricing on the provider's site before committing.
`;

export async function dispatch({ command, flags = {} }, fetcher, out = console) {
  switch (command) {
    case "models":
      await runModels(flags, fetcher);
      return 0;
    case "cost":
      await runCost(flags, fetcher);
      return 0;
    case "project":
      await runProject(flags, fetcher);
      return 0;
    case "benchmark":
      await runBenchmark(flags, fetcher);
      return 0;
    case "help":
    case "--help":
    case "-h":
    case null:
    case undefined:
      out.log(HELP);
      return 0;
    default:
      out.error(`Unknown command: ${command}\n`);
      out.error(HELP);
      return 1;
  }
}