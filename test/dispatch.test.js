import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { dispatch, HELP } from "../lib/dispatch.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIX = (name) => JSON.parse(readFileSync(path.join(__dirname, "fixtures", name), "utf8"));

// A fake console that records log/error output separately. The capture arrays
// live under distinct names (logText/errText) so they don't shadow the log /
// error methods on the returned object.
function fakeOut() {
  const logText = [];
  const errText = [];
  return {
    log: (...a) => logText.push(a.join(" ")),
    error: (...a) => errText.push(a.join(" ")),
    logText,
    errText,
  };
}

function stubFetcher(fixtureByPath) {
  return async (p) => {
    const entry = Object.keys(fixtureByPath).find((k) => p.includes(k));
    assert.ok(entry, `stub fetcher got unexpected path: ${p}`);
    return structuredClone(fixtureByPath[entry]);
  };
}

test("no command (null) prints help and returns 0", async () => {
  const out = fakeOut();
  const code = await dispatch({ command: null }, stubFetcher({}), out);
  assert.equal(code, 0);
  assert.equal(out.logText[0], HELP);
});

test("'help' prints help and returns 0", async () => {
  const out = fakeOut();
  const code = await dispatch({ command: "help" }, stubFetcher({}), out);
  assert.equal(code, 0);
  assert.equal(out.logText[0], HELP);
});

test("an unknown command errors and returns 1", async () => {
  const out = fakeOut();
  const code = await dispatch({ command: "bogus" }, stubFetcher({}), out);
  assert.equal(code, 1);
  assert.match(out.errText[0], /Unknown command: bogus/);
});

test("a thrown user error propagates (caller maps it to a non-zero exit)", async () => {
  const out = fakeOut();
  await assert.rejects(
    () => dispatch({ command: "cost", flags: { in: "1" } }, stubFetcher({}), out),
    /Missing required -m/
  );
});

test("'models' dispatches to the command and returns 0", async () => {
  // Command modules write to the global console.log, so capture it directly.
  const lines = [];
  const orig = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try {
    const fetcher = stubFetcher({ "/pricing.json": FIX("catalog.json") });
    const code = await dispatch({ command: "models" }, fetcher);
    assert.equal(code, 0);
    assert.match(lines.join("\n"), /Gemma 4 31B/);
  } finally {
    console.log = orig;
  }
});

test("'benchmark' dispatches with all flags + --no-open (no stdin, no browser)", async () => {
  const lines = [];
  const orig = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try {
    const code = await dispatch(
      {
        command: "benchmark",
        flags: {
          tag: "qwen3.6:35b-a3b-q4_K_M", tps: "42.5", "memory-used": "18.2",
          context: "4096", chip: "M4 Pro", memory: "24", "no-open": true,
        },
      },
      stubFetcher({})
    );
    assert.equal(code, 0);
    const out = lines.join("\n");
    assert.match(out, /ollama run qwen3\.6:35b-a3b-q4_K_M/);
    assert.match(out, /\/benchmarks\/new\?/);
  } finally {
    console.log = orig;
  }
});