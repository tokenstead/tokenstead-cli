import test from "node:test";
import assert from "node:assert/strict";
import { costUsd } from "../lib/cost.js";

const approx = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} !~= ${expected}`);

test("costUsd converts per-1M prices to a token-count cost", () => {
  const c = costUsd({ inputTokens: 1_000_000, outputTokens: 500_000 }, {
    input_per_1m: 0.60,
    output_per_1m: 2.20,
    cache_per_1m: 0.15,
  });
  // 1M in @ $0.60 = $0.60; 500k out @ $2.20/M = $1.10
  approx(c.input, 0.6);
  approx(c.output, 1.1);
  approx(c.cache, 0);
  approx(c.total, 1.7);
});

test("costUsd handles cache tokens", () => {
  const c = costUsd({ cacheTokens: 2_000_000 }, { cache_per_1m: 0.15 });
  approx(c.cache, 0.3);
  approx(c.total, 0.3);
});

test("costUsd treats missing/null price fields as zero, never NaN", () => {
  const c = costUsd({ inputTokens: 1000, outputTokens: 1000, cacheTokens: 1000 }, {
    input_per_1m: 0.10,
    output_per_1m: null,
    cache_per_1m: null,
  });
  approx(c.input, 0.0001);
  assert.equal(c.output, 0);
  assert.equal(c.cache, 0);
  assert.ok(Number.isFinite(c.total));
});

test("costUsd defaults missing token counts to zero", () => {
  const c = costUsd({}, { input_per_1m: 5, output_per_1m: 25 });
  assert.equal(c.total, 0);
});