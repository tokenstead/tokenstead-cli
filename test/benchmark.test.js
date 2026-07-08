import test from "node:test";
import assert from "node:assert/strict";
import { ollamaRunCommand, buildNotes, buildBenchmarkUrl, DEFAULT_CONTEXT_TOKENS } from "../lib/benchmark.js";
import { runBenchmark } from "../lib/commands/benchmark.js";

// ---- Pure helpers ----

test("ollamaRunCommand prints the exact tag, no paraphrase", () => {
  assert.equal(ollamaRunCommand("qwen3.6:35b-a3b-q4_K_M"), "ollama run qwen3.6:35b-a3b-q4_K_M");
});

test("buildNotes includes the tag, chip, memory, context, and tps", () => {
  const notes = buildNotes({
    tag: "qwen3.6:35b-a3b-q4_K_M",
    chipName: "M4 Pro",
    memoryGb: 24,
    memoryUsedGb: 18.2,
    contextTokens: 4096,
    tps: 42.5,
  });
  assert.match(notes, /qwen3\.6:35b-a3b-q4_K_M/);
  assert.match(notes, /M4 Pro/);
  assert.match(notes, /24GB/);
  assert.match(notes, /used 18\.2GB/);
  assert.match(notes, /4096 ctx/);
  assert.match(notes, /42\.5 tok\/s/);
  assert.match(notes, /^First-party measurement via tokenstead CLI:/);
});

test("buildBenchmarkUrl includes the measurement fields and notes, defaults context to 4096", () => {
  const url = buildBenchmarkUrl({
    tag: "qwen3.6:35b-a3b-q4_K_M",
    tps: 42.5,
    memoryGb: 24,
    memoryUsedGb: 18.2,
    chipName: "M4 Pro",
  });
  assert.match(url, /^https:\/\/tokenstead\.ai\/benchmarks\/new\?/);
  assert.match(url, /tokens_per_second=42\.5/);
  assert.match(url, /memory_gb=24/);
  assert.match(url, /memory_used_gb=18\.2/);
  assert.match(url, /context_tokens_used=4096/);
  // notes is URL-encoded.
  assert.match(url, /notes=First-party\+measurement/);
  // chip_id / model_variant_id are not set -> absent.
  assert.ok(!/chip_id=/.test(url));
  assert.ok(!/model_variant_id=/.test(url));
});

test("buildBenchmarkUrl includes chip_id / model_variant_id / runtime_id only when valid positive ints", () => {
  const url = buildBenchmarkUrl({
    tag: "x", tps: 10, chipId: 7, variantId: 12, runtimeId: 3,
  });
  assert.match(url, /chip_id=7/);
  assert.match(url, /model_variant_id=12/);
  assert.match(url, /runtime_id=3/);

  const url2 = buildBenchmarkUrl({ tag: "x", tps: 10, chipId: "not-an-int", variantId: -5 });
  assert.ok(!/chip_id=/.test(url2));
  assert.ok(!/model_variant_id=/.test(url2));
});

test("buildBenchmarkUrl respects --api override", () => {
  const url = buildBenchmarkUrl({ api: "https://staging.tokenstead.ai/", tag: "x", tps: 1 });
  assert.match(url, /^https:\/\/staging\.tokenstead\.ai\/benchmarks\/new\?/);
});

test("buildBenchmarkUrl omits tokens_per_second when tps is missing/invalid", () => {
  const url = buildBenchmarkUrl({ tag: "x" });
  assert.ok(!/tokens_per_second=/.test(url));
  // notes is still present.
  assert.match(url, /notes=/);
});

// ---- Command (stubbed IO) ----

// A stub ask that returns answers from a queue, recording prompts so a test
// can assert the wizard asked the right questions in order.
function stubAsk(answers) {
  const queue = [...answers];
  const prompts = [];
  return {
    ask: async (prompt, def) => {
      prompts.push({ prompt, def });
      const next = queue.shift();
      return next === undefined ? (def !== undefined ? String(def) : "") : String(next);
    },
    prompts,
  };
}

function fakeOut() {
  const logText = [];
  return { log: (...a) => logText.push(a.join(" ")), logText };
}

test("runBenchmark prints the ollama command, prompts in order, opens the deep-link", async () => {
  const ask = stubAsk(["42.5", "18.2", , "M4 Pro", "24"]); // tps, used, ctx(default), chip, memory
  const opened = [];
  const out = fakeOut();
  await runBenchmark(
    { tag: "qwen3.6:35b-a3b-q4_K_M" },
    null,
    { ask: ask.ask, open: async (u) => { opened.push(u); }, log: out.log }
  );
  const text = out.logText.join("\n");
  assert.match(text, /ollama run qwen3\.6:35b-a3b-q4_K_M/);
  assert.match(text, /\/benchmarks\/new\?/);
  // The opener was called with the built URL.
  assert.equal(opened.length, 1);
  assert.match(opened[0], /tokens_per_second=42\.5/);
  assert.match(opened[0], /context_tokens_used=4096/);
  // The tag came from --tag, so the first prompt is for the measurement.
  assert.match(ask.prompts[0].prompt, /Measured tok\/s/);
  assert.match(ask.prompts[1].prompt, /Memory used/);
});

test("runBenchmark --no-open prints the URL but does not open a browser", async () => {
  const ask = stubAsk(["10", "8", , "RTX 5090", "32"]);
  const opened = [];
  const out = fakeOut();
  await runBenchmark(
    { tag: "x:y", "no-open": true },
    null,
    { ask: ask.ask, open: async (u) => { opened.push(u); }, log: out.log }
  );
  assert.equal(opened.length, 0);
  assert.match(out.logText.join("\n"), /\/benchmarks\/new\?/);
});

test("runBenchmark --json emits parseable JSON with the url and measurement, no browser open", async () => {
  const ask = stubAsk([]);
  const opened = [];
  const out = fakeOut();
  await runBenchmark(
    { tag: "qwen3.6:35b-a3b-q4_K_M", tps: "42.5", "memory-used": "18.2", chip: "M4 Pro", memory: "24", json: true },
    null,
    { ask: ask.ask, open: async (u) => { opened.push(u); }, log: out.log }
  );
  const parsed = JSON.parse(out.logText.join("\n"));
  assert.equal(parsed.tag, "qwen3.6:35b-a3b-q4_K_M");
  assert.equal(parsed.measured.tps, 42.5);
  assert.equal(parsed.rig.chip, "M4 Pro");
  assert.match(parsed.submit_url, /\/benchmarks\/new\?/);
  assert.equal(opened.length, 0);
});

test("runBenchmark throws when no tag is given and the prompt is empty", async () => {
  const ask = stubAsk([""]);
  await assert.rejects(
    () => runBenchmark({}, null, { ask: ask.ask, open: async () => {}, log: () => {} }),
    /Missing ollama tag/
  );
});

test("runBenchmark uses flag values to bypass prompts entirely", async () => {
  const ask = stubAsk([]); // no answers queued; any prompt would shift undefined -> default/""
  const opened = [];
  const out = fakeOut();
  await runBenchmark(
    { tag: "x:y", tps: "12", "memory-used": "6", context: "8192", chip: "M2", memory: "16" },
    null,
    { ask: ask.ask, open: async (u) => { opened.push(u); }, log: out.log }
  );
  // No prompt was needed because every field was supplied via flags.
  assert.equal(ask.prompts.length, 0);
  assert.match(opened[0], /context_tokens_used=8192/);
  assert.match(opened[0], /tokens_per_second=12/);
});