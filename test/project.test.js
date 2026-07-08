import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateProjectTokens,
  CODE_TOKENS_PER_LOC,
  CHARS_PER_TOKEN,
} from "../lib/project.js";

test("estimateProjectTokens sizes output tokens as loc * CODE_TOKENS_PER_LOC", () => {
  const est = estimateProjectTokens({ loc: 1500, task: "build a REST API" });
  assert.equal(est.loc, 1500);
  assert.equal(est.outputTokens, 1500 * CODE_TOKENS_PER_LOC);
});

test("estimateProjectTokens sizes prompt tokens from task text length", () => {
  const task = "a".repeat(1000);
  const est = estimateProjectTokens({ loc: 100, task });
  assert.equal(est.promptTokens, Math.ceil(1000 / CHARS_PER_TOKEN));
  // prompt tokens drive input, floored at instructionFloor for short tasks.
  assert.equal(est.inputTokens, Math.max(256, est.promptTokens));
});

test("estimateProjectTokens floors input tokens when no task is given", () => {
  const est = estimateProjectTokens({ loc: 500 });
  // No task -> promptTokens 0, input floored at instructionFloor (256).
  assert.equal(est.promptTokens, 0);
  assert.equal(est.inputTokens, 256);
  assert.equal(est.outputTokens, 500 * CODE_TOKENS_PER_LOC);
});

test("estimateProjectTokens is robust to a non-numeric loc", () => {
  const est = estimateProjectTokens({ loc: "banana", task: "x" });
  assert.equal(est.loc, 0);
  assert.equal(est.outputTokens, 0);
});