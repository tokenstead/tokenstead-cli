// Minimal, zero-dependency argument parser. Handles one optional leading
// command plus `--flag value`, `--flag=value`, `-f value`, `-f=value`, and
// boolean `--flag` / `-f` forms. Both single-dash short flags (e.g. `-m`) and
// double-dash long flags (e.g. `--model`) are accepted; the stored key is the
// flag with leading dashes stripped, so `-m` and `--model` map to `flags.m`
// and `flags.model` respectively (commands accept either).
//
// Returns: { command: string|null, flags: object, positional: string[] }
export function parseArgs(argv) {
  const command = argv[0] && !argv[0].startsWith("-") ? argv[0] : null;
  const flags = {};
  const positional = [];
  const rest = command ? argv.slice(1) : argv;

  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "-" || !a.startsWith("-")) {
      positional.push(a);
      continue;
    }

    // Strip leading dashes (one or two) so `-m` and `--m` behave the same.
    const stripped = a.replace(/^-+/, "");
    const eq = stripped.indexOf("=");
    if (eq > -1) {
      flags[stripped.slice(0, eq)] = stripped.slice(eq + 1);
      continue;
    }
    const key = stripped;
    const next = rest[i + 1];
    // A boolean flag is one with no value, or whose would-be value is the
    // next flag. Otherwise consume the next token as the value.
    if (next === undefined || next.startsWith("-")) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i++;
    }
  }

  return { command, flags, positional };
}