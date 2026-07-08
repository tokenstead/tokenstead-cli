import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { runModels } from "../lib/commands/models.js";
import { runCost } from "../lib/commands/cost.js";
import { runProject } from "../lib/commands/project.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIX = (name) => JSON.parse(readFileSync(path.join(__dirname, "fixtures", name), "utf8"));

// Capture console.log lines into an array. Returns { lines, restore }.
function captureConsole() {
  const lines = [];
  const orig = console.log;
  console.log = (...args) => { lines.push(args.join(" ")); };
  return { lines, restore: () => { console.log = orig; } };
}

// A stub fetcher keyed by path substring -> fixture. Asserts the requested
// path so a wrong URL fails the test instead of silently passing.
function stubFetcher(fixtureByPath) {
  return async (p) => {
    const entry = Object.keys(fixtureByPath).find((k) => p.includes(k));
    assert.ok(entry, `stub fetcher got unexpected path: ${p}`);
    return structuredClone(fixtureByPath[entry]);
  };
}

test("models command prints a cheapest-first table with all models", async () => {
  const fetcher = stubFetcher({ "/pricing.json": FIX("catalog.json") });
  const { lines, restore } = captureConsole();
  try {
    await runModels({}, fetcher);
  } finally { restore(); }
  const out = lines.join("\n");
  // Cheapest input first: Gemma 4 31B ($0.10/M) before GLM 5.2 ($0.60/M).
  const gemmaIdx = out.indexOf("Gemma 4 31B");
  const glmIdx = out.indexOf("GLM 5.2");
  assert.ok(gemmaIdx > -1 && glmIdx > -1);
  assert.ok(gemmaIdx < glmIdx, "cheapest-input model should list first");
  assert.match(out, /\$0\.10\/M/);
  assert.match(out, /\$0\.60\/M/);
  assert.match(out, /pricing page/);
  assert.match(out, /2 models/);
});

test("models --json dumps the raw feed", async () => {
  const fetcher = stubFetcher({ "/pricing.json": FIX("catalog.json") });
  const { lines, restore } = captureConsole();
  try {
    await runModels({ json: true }, fetcher);
  } finally { restore(); }
  const parsed = JSON.parse(lines.join("\n"));
  assert.equal(parsed.source, "tokenstead.ai");
  assert.equal(parsed.models.length, 2);
  assert.equal(parsed.models[0].slug, "gemma-4-31b");
});

test("cost command prices an input/output mix against cheapest by default", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  const { lines, restore } = captureConsole();
  try {
    await runCost({ m: "glm-5-2", in: "1000000", out: "500000" }, fetcher);
  } finally { restore(); }
  const out = lines.join("\n");
  assert.match(out, /GLM 5\.2/);
  assert.match(out, /Z\.ai \(cheapest\)/);
  // 1M in @ $0.60 = $0.60 ; 500k out @ $2.20/M = $1.10 ; total $1.70
  assert.match(out, /Total: \$1\.70/);
  assert.match(out, /pricing page/i);
});

test("cost --provider prices against a named provider, not cheapest", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  const { lines, restore } = captureConsole();
  try {
    await runCost({ m: "glm-5-2", in: "1000000", out: "0", provider: "OpenRouter" }, fetcher);
  } finally { restore(); }
  const out = lines.join("\n");
  assert.match(out, /OpenRouter \(provider\)/);
  // 1M in @ $0.88 = $0.88
  assert.match(out, /Total: \$0\.88/);
});

test("cost command errors on an unknown provider name", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  await assert.rejects(
    () => runCost({ m: "glm-5-2", in: "1", provider: "Nobody" }, fetcher),
    /No provider named "Nobody"/
  );
});

test("cost command errors when -m is missing", async () => {
  const fetcher = stubFetcher({});
  await assert.rejects(() => runCost({ in: "1" }, fetcher), /Missing required -m/);
});

test("cost --json emits a parseable, shape-stable result", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  const { lines, restore } = captureConsole();
  try {
    await runCost({ m: "glm-5-2", in: "1000", out: "500", cache: "200", json: true }, fetcher);
  } finally { restore(); }
  const parsed = JSON.parse(lines.join("\n"));
  assert.equal(parsed.priced_via.provider, "Z.ai");
  assert.equal(parsed.priced_via.source, "cheapest");
  assert.equal(parsed.tokens.input, 1000);
  assert.equal(parsed.tokens.cache, 200);
  assert.ok(typeof parsed.cost_usd.total === "number");
  assert.equal(parsed.pricing_page, "https://tokenstead.ai/models/glm-5-2/pricing");
});

test("project command estimates tokens and costs a codegen job", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  const { lines, restore } = captureConsole();
  try {
    await runProject({ m: "glm-5-2", loc: "1500", task: "REST API with auth and tests" }, fetcher);
  } finally { restore(); }
  const out = lines.join("\n");
  assert.match(out, /1500 LOC/);
  assert.match(out, /code \(output\)/);
  assert.match(out, /prompt \(input\)/);
  assert.match(out, /Total: \$/);
});

test("project command errors when --loc is missing", async () => {
  const fetcher = stubFetcher({ "/models/glm-5-2/pricing.json": FIX("model-pricing.json") });
  await assert.rejects(
    () => runProject({ m: "glm-5-2", task: "x" }, fetcher),
    /Missing required --loc/
  );
});