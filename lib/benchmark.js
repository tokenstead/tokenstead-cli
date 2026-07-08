// Pure helpers for the `tokenstead benchmark` wizard. Kept free of IO so the
// URL/notes/command construction is unit-testable without spawning a process
// or stubbing stdin. The command module (lib/commands/benchmark.js) handles the
// interactive prompts and browser open, delegating the shape of the deep-link
// and the printed ollama command to these functions.
//
// The deep-link targets /benchmarks/new on tokenstead.ai, whose controller
// pre-fills the submission form from query params (see
// BenchmarksController#prefilled_benchmark_params). It coerces the numeric
// measurement fields (tokens_per_second, memory_gb, memory_used_gb,
// context_tokens_used) and notes; chip_id / model_variant_id / runtime_id are
// optional positive-int pre-fills for users who know them, otherwise the
// submitter picks chip + variant from the form's dropdowns.

export const DEFAULT_CONTEXT_TOKENS = 4096;

// The exact command a user runs to load a model in ollama. Printed verbatim so
// there is no ambiguity about the tag.
export function ollamaRunCommand(tag) {
  return `ollama run ${tag}`;
}

// A short, structured first-party note appended to the submission so a
// moderator can see exactly how the number was produced. ollama prints tok/s
// after each response; memory_used is what ollama reports (or `ollama ps`).
export function buildNotes({ tag, chipName, memoryGb, memoryUsedGb, contextTokens, tps } = {}) {
  const parts = [];
  if (tag) parts.push(`ollama ${tag}`);
  if (chipName) parts.push(`chip ${chipName}`);
  if (memoryGb) parts.push(`${memoryGb}GB`);
  if (memoryUsedGb) parts.push(`used ${memoryUsedGb}GB`);
  if (contextTokens) parts.push(`${contextTokens} ctx`);
  if (tps) parts.push(`${tps} tok/s`);
  return `First-party measurement via tokenstead CLI: ${parts.join(", ")}`;
}

// Build the /benchmarks/new deep-link from the measured values. Only params
// with a value are included so the URL stays clean. Values are coerced to
// numbers where the server expects them; notes is URL-encoded.
export function buildBenchmarkUrl(params = {}) {
  const {
    api,
    tag,
    tps,
    memoryGb,
    memoryUsedGb,
    contextTokens = DEFAULT_CONTEXT_TOKENS,
    chipId,
    variantId,
    runtimeId,
    chipName,
  } = params;

  const base = (api || process.env.TOKENSTEAD_API || "https://tokenstead.ai").replace(/\/$/, "");
  const q = new URLSearchParams();

  const num = (v) => {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const tpsNum = num(tps);
  if (tpsNum !== null) q.set("tokens_per_second", String(tpsNum));
  const memNum = num(memoryGb);
  if (memNum !== null) q.set("memory_gb", String(memNum));
  const usedNum = num(memoryUsedGb);
  if (usedNum !== null) q.set("memory_used_gb", String(usedNum));
  const ctxNum = num(contextTokens);
  if (ctxNum !== null) q.set("context_tokens_used", String(Math.trunc(ctxNum)));

  const idNum = (v) => {
    const n = num(v);
    return n !== null && Number.isInteger(n) && n > 0 ? n : null;
  };
  const cid = idNum(chipId);
  if (cid !== null) q.set("chip_id", String(cid));
  const vid = idNum(variantId);
  if (vid !== null) q.set("model_variant_id", String(vid));
  const rid = idNum(runtimeId);
  if (rid !== null) q.set("runtime_id", String(rid));

  const notes = buildNotes({ tag, chipName, memoryGb, memoryUsedGb, contextTokens: ctxNum, tps: tpsNum });
  q.set("notes", notes);

  return `${base}/benchmarks/new?${q.toString()}`;
}