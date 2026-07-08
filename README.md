# tokenstead-cli

A small, zero-dependency command-line companion to [tokenstead.ai](https://tokenstead.ai) - the hardware-first AI ModelDex. It reads tokenstead's public JSON pricing feeds and lets you list models, price a token mix against any provider, and estimate the token cost of a codegen project, straight from your terminal.

No API key, no account, no network calls to a paid API. The data is the same synced, source-cited pricing you see on the site.

## Install

Once published, run once without installing:

```sh
npx tokenstead models
```

Or install globally:

```sh
npm install -g tokenstead
tokenstead models
```

While this is source-only, run it straight from the checkout:

```sh
node bin/tokenstead.js models
```

## Commands

### `tokenstead models`

List every model with active per-token API pricing, cheapest input price first, with the provider count and a link to the per-model pricing page.

```sh
tokenstead models
tokenstead models --json      # raw catalog feed
```

### `tokenstead cost -m <slug>`

Price a token mix against one model's providers. Defaults to the cheapest provider; `--provider` picks a named one (case-insensitive).

```sh
tokenstead cost -m glm-5-2 --in 1000000 --out 200000
tokenstead cost -m glm-5-2 --in 1000000 --out 200000 --provider openrouter
tokenstead cost -m llama-3-1-8b-instruct --in 12000 --out 3000 --cache 8000 --json
```

Flags: `--in`, `--out`, `--cache` are token counts; `--json` emits machine-readable output; `-m`/`--model` is the slug from `tokenstead models`.

### `tokenstead project --loc <n> -m <slug>`

Estimate the token budget and API cost of a codegen project. The estimate is a transparent heuristic, printed in the output so you can see exactly what drove it:

- **output tokens** = `loc * 120` (generated code is heavier than the visible line - scaffolding, comments, step-by-step - so 120 tokens/LOC at roughly 4 chars/token).
- **input tokens** = the task prompt, sized from `--task` text length at roughly 4 chars/token, floored at 256 for the instruction/context portion when no `--task` is given.

```sh
tokenstead project --loc 1500 --task "REST API with auth and tests" -m qwen3-235b-a22b
```

These heuristics are approximate. For an exact quote on a real prompt, count its tokens and use `tokenstead cost`.

### `tokenstead benchmark --tag <ollama_tag>`

A first-party measurement wizard. Prints the exact `ollama run <tag>` command for a model, walks you through capturing the tok/s, memory used, and context you observe, then opens a pre-filled deep-link to `/benchmarks/new` so your number lands in the database as a real community-verified row instead of a bandwidth-formula estimate. This is how a flagged "estimated" combo on the site becomes "measured."

```sh
tokenstead benchmark --tag qwen3.6:35b-a3b-q4_K_M
tokenstead benchmark --tag qwen3.6:35b-a3b-q4_K_M --tps 42.5 --memory-used 18.2 --chip "M4 Pro" --memory 24 --no-open
tokenstead benchmark --tag qwen3.6:35b-a3b-q4_K_M --tps 42.5 --memory-used 18.2 --chip "M4 Pro" --memory 24 --json
```

The interactive flow prompts for any field you do not pass as a flag, so you can run it with no arguments after `ollama run` finishes. `--no-open` prints the deep-link without launching a browser; `--json` emits the measurement and URL as JSON for scripting. The deep-link pre-fills the numeric measurement fields (`tokens_per_second`, `memory_gb`, `memory_used_gb`, `context_tokens_used`) and a structured first-party note - you pick the chip and model variant from the form's dropdowns. Optional `--chip-id`, `--variant-id`, and `--runtime-id` flags pre-fill those dropdowns too if you know the IDs.

## Options

| Flag | Applies to | Meaning |
| --- | --- | --- |
| `-m`, `--model <slug>` | cost, project | model slug (see `tokenstead models`) |
| `--tag <ollama_tag>` | benchmark | ollama model tag, e.g. `qwen3.6:35b-a3b-q4_K_M` |
| `--in`, `--out`, `--cache <n>` | cost | input / output / cached-prompt token counts |
| `--loc <n>` | project | lines of code to generate |
| `--task <text>` | project | task description; drives prompt token estimate |
| `--provider <name>` | cost | price against a named provider instead of cheapest |
| `--tps <n>` | benchmark | measured tok/s (bypasses the prompt) |
| `--memory-used <GB>` | benchmark | memory ollama reported (see `ollama ps`) |
| `--chip <name>` | benchmark | chip name for the notes, e.g. "M4 Pro" |
| `--memory <GB>` | benchmark | system memory in GB |
| `--no-open` | benchmark | print the deep-link without opening a browser |
| `--api <url>` | all | override the base host (default `https://tokenstead.ai`) |
| `--json` | all | emit machine-readable JSON instead of tables |

`TOKENSTEAD_API` env var does the same as `--api` (handy for pointing at a staging host).

## Data

Pricing is synced from OpenRouter and verified regularly, and every provider row on the site carries a `pricing_verified_at` timestamp and a link back to the provider's own pricing page. Always confirm current pricing on the provider's site before committing to a number. The CLI surfaces `verified_at` and an `any_stale` flag in `--json` output for the same reason.

## Library

The helpers are importable from JS, so you can reuse the cost math or feed client in another project without shelling out:

```js
import { costUsd, fetchJson, estimateProjectTokens } from "tokenstead";

const price = { input_per_1m: 0.6, output_per_1m: 2.2 };
costUsd({ inputTokens: 1_000_000, outputTokens: 500_000 }, price);
// { input: 0.6, output: 1.1, cache: 0, total: 1.7 }

const feed = await fetchJson("/pricing.json");
```

## Develop

Zero runtime and zero dev dependencies - tests use Node's built-in test runner.

```sh
npm test                       # run the suite
npm run test:verbose           # spec reporter
node bin/tokenstead.js help    # run locally
```

Requires Node 20 or newer (uses global `fetch` and `node:test`).

## License

MIT. Data and pricing are courtesy of tokenstead.ai and its upstream providers; verify independently before any commercial decision.