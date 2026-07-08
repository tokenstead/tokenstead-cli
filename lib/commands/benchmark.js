// `tokenstead benchmark` - a first-party measurement wizard. Prints the exact
// `ollama run <tag>` command for a model, prompts for the measured tok/s /
// memory / context the user observes, and opens a pre-filled deep-link to
// /benchmarks/new so the number lands in the DB as a real community-verified
// row instead of a bandwidth-formula estimate. This is the mechanism that
// turns a flagged "estimated" combo into "measured" on the site.
//
// No JSON feed is needed (the measurement comes from the user's own ollama
// run), so `fetcher` is accepted for dispatch-shape uniformity but unused.
//
// Flags:
//   --tag <ollama_tag>      ollama model tag, e.g. qwen3.6:35b-a3b-q4_K_M
//   --tps <n>               measured tok/s (bypasses the prompt)
//   --memory-used <GB>     memory ollama reported (bypasses the prompt)
//   --context <n>           context tokens used (default 4096)
//   --chip <name>           chip name, e.g. "M4 Pro" (for the notes)
//   --memory <GB>           system memory (bypasses the prompt)
//   --chip-id <n>           optional: pre-fill the chip dropdown by id
//   --variant-id <n>        optional: pre-fill the model variant dropdown by id
//   --runtime-id <n>        optional: pre-fill the runtime dropdown by id
//   --api URL               override the base host
//   --json                  emit machine-readable JSON instead of the wizard text
//   --no-open               do not open the browser (default is to open it)
//
// IO is injectable: `io.ask(prompt, default)` returns a string answer and
// `io.open(url)` opens a browser. Both default to real implementations so the
// bin entry calls runBenchmark(flags, fetcher) with no third arg.
import readline from "node:readline/promises";
import { spawn } from "node:child_process";
import {
  ollamaRunCommand,
  buildBenchmarkUrl,
  DEFAULT_CONTEXT_TOKENS,
} from "../benchmark.js";

// Real prompt: reads a line from stdin. Returns the default when the user
// presses enter on an empty line. Kept here (not in the pure module) so the
// pure module has no IO.
async function defaultAsk(prompt, defaultValue) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const suffix = defaultValue !== undefined ? ` [${defaultValue}]` : "";
    let answer = await rl.question(`${prompt}${suffix}: `);
    answer = answer.trim();
    if (answer === "" && defaultValue !== undefined) return String(defaultValue);
    return answer;
  } finally {
    rl.close();
  }
}

// Real opener: best-effort platform open using spawn with an argument array
// (no shell) so a URL containing shell metacharacters cannot inject commands.
// Resolves on exit (or error); a failure just logs a hint - the URL was
// already printed, so the user can open it manually.
function defaultOpen(url) {
  return new Promise((resolve) => {
    let child;
    if (process.platform === "win32") {
      // `start` is a cmd builtin, so invoke cmd with /c. url is a separate
      // argv element (shell: false), not interpolated into a string.
      child = spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
    } else {
      const prog = process.platform === "darwin" ? "open" : "xdg-open";
      child = spawn(prog, [url], { stdio: "ignore" });
    }
    child.on("error", () => {
      console.error(`Could not open browser automatically. Open this URL manually:\n${url}`);
    });
    child.on("exit", resolve);
    // If nothing fires (unlikely), don't hang the wizard.
    setTimeout(resolve, 1500);
  });
}

function val(flags, ...keys) {
  for (const k of keys) {
    if (flags[k] !== undefined && flags[k] !== true) return flags[k];
  }
  return undefined;
}

export async function runBenchmark(flags = {}, _fetcher, io = {}) {
  const ask = io.ask || defaultAsk;
  const open = io.open || defaultOpen;
  const log = io.log || console.log;

  const tag = val(flags, "tag") || await ask("Ollama model tag (e.g. qwen3.6:35b-a3b-q4_K_M)");
  if (!tag) {
    throw new Error("Missing ollama tag. Pass --tag <tag> or enter one at the prompt.");
  }

  // Step 1: tell the user exactly what to run. This is the whole point - a
  // copy-pasteable command, not a paraphrase. Skipped in --json mode so the
  // machine output is clean.
  if (!flags.json) {
    log("Run it locally and let ollama warm up (the first reply is slow):");
    log(`  ${ollamaRunCommand(tag)}`);
    log("Ollama prints tok/s after each response. Use a realistic prompt, then enter the number below.");
    log("");
  }

  // Step 2: capture the measurement. Each field can be bypassed with a flag so
  // the wizard is also scriptable.
  const tps = val(flags, "tps", "tokens_per_second") || await ask("Measured tok/s");
  const memoryUsedGb = val(flags, "memory-used", "memory_used_gb") || await ask("Memory used in GB (see `ollama ps`)");
  const contextTokens = val(flags, "context", "context_tokens", "context-tokens") || await ask("Context tokens used", DEFAULT_CONTEXT_TOKENS);
  const chipName = val(flags, "chip", "chip-name") || await ask("Chip name (e.g. M4 Pro, RTX 5090)");
  const memoryGb = val(flags, "memory", "memory-gb", "memory_gb") || await ask("System memory in GB (e.g. 24)");

  const url = buildBenchmarkUrl({
    api: flags.api,
    tag,
    tps,
    memoryGb,
    memoryUsedGb,
    contextTokens,
    chipName,
    chipId: val(flags, "chip-id", "chip_id"),
    variantId: val(flags, "variant-id", "model_variant_id", "variant_id"),
    runtimeId: val(flags, "runtime-id", "runtime_id"),
  });

  if (flags.json) {
    log(JSON.stringify({
      tag,
      ollama_command: ollamaRunCommand(tag),
      measured: { tps: Number(tps), memory_used_gb: Number(memoryUsedGb), context_tokens: Number(contextTokens) },
      rig: { chip: chipName, memory_gb: Number(memoryGb) },
      submit_url: url,
    }, null, 2));
    return;
  }

  log("Submit your measurement (chip + model variant are picked on the form):");
  log(url);
  log("");

  if (flags["no-open"] || flags.noOpen) return;
  log("Opening in your browser...");
  await open(url);
}