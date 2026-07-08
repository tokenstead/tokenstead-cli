import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../lib/args.js";

test("parseArgs pulls a leading non-flag token as the command", () => {
  const r = parseArgs(["models", "--json"]);
  assert.equal(r.command, "models");
  assert.deepEqual(r.flags, { json: true });
  assert.deepEqual(r.positional, []);
});

test("parseArgs handles --flag value, --flag=value, and boolean --flag", () => {
  const r = parseArgs(["cost", "-m", "glm-5-2", "--in=12000", "--out", "3000", "--json"]);
  assert.equal(r.command, "cost");
  assert.equal(r.flags.m, "glm-5-2");
  assert.equal(r.flags.in, "12000");
  assert.equal(r.flags.out, "3000");
  assert.equal(r.flags.json, true);
});

test("parseArgs treats a flag with no following value as boolean, even mid-list", () => {
  // --json is followed by another flag, so it is boolean; --in takes 1000.
  const r = parseArgs(["cost", "--json", "--in", "1000", "-m", "x"]);
  assert.equal(r.flags.json, true);
  assert.equal(r.flags.in, "1000");
  assert.equal(r.flags.m, "x");
});

test("parseArgs with no command returns null command and flags only", () => {
  const r = parseArgs(["--help"]);
  assert.equal(r.command, null);
  assert.equal(r.flags.help, true);
});

test("parseArgs collects bare values into positional", () => {
  const r = parseArgs(["models", "extra"]);
  assert.equal(r.command, "models");
  assert.deepEqual(r.positional, ["extra"]);
});