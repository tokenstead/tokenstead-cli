#!/usr/bin/env node
// Entrypoint for `tokenstead` - companion CLI for tokenstead.ai.
// Parses argv, dispatches to a command, and converts the dispatch result /
// thrown error into a process exit code. All output + routing logic lives in
// lib/dispatch.js so it is unit-testable without spawning a process.
import { parseArgs } from "../lib/args.js";
import { dispatch } from "../lib/dispatch.js";
import { fetchJson } from "../lib/api.js";

const { command, flags } = parseArgs(process.argv.slice(2));

dispatch({ command, flags }, fetchJson)
  .then((code) => {
    if (code) process.exitCode = code;
  })
  .catch((err) => {
    console.error(`error: ${err.message}`);
    console.error("Run `tokenstead help` for usage.");
    process.exitCode = 1;
  });