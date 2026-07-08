import test from "node:test";
import assert from "node:assert/strict";
import { formatUsd, formatTokens, table } from "../lib/format.js";

test("formatUsd trims trailing zeros and scales decimals by magnitude", () => {
  assert.equal(formatUsd(0), "$0");
  assert.equal(formatUsd(0.0004), "$0.0004");
  assert.equal(formatUsd(0.1), "$0.10");
  assert.equal(formatUsd(0.125), "$0.125");
  assert.equal(formatUsd(0.12), "$0.12");
  assert.equal(formatUsd(1.7), "$1.70");
  assert.equal(formatUsd(12.5), "$12.50");
});

test("formatTokens groups with thousands separators", () => {
  assert.equal(formatTokens(12000), "12,000");
  assert.equal(formatTokens(1000000), "1,000,000");
});

test("table aligns columns to the widest cell and draws a separator", () => {
  const out = table(["a", "b"], [["1", "22"], ["333", "4"]]);
  const lines = out.split("\n");
  assert.equal(lines.length, 4); // header, sep, 2 rows
  assert.equal(lines[1], "--- --"); // widths 3 and 2
  // Each data row is left-padded to the column width.
  assert.match(lines[2], /^1\s+22/);
  assert.match(lines[3], /^333\s+4/);
});