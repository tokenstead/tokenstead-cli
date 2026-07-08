// Project-level token estimation for the `project` command. These are
// transparent, documented heuristics - not a tokenizer. The constants are
// conservative and surfaced in the command output so the user sees exactly
// what drove the number, never a black-box estimate.
//
//   CODE_TOKENS_PER_LOC - generated code tokens per source line. Generation
//     emits more than the visible line: surrounding scaffolding, comments,
//     and the model's own step-by-step. 120 tokens/LOC sits around 4 chars
//     per token at ~30 chars/LOC plus generation overhead.
//   CHARS_PER_TOKEN - prompt text token density. ~4 chars/token is the
//     standard rough English/code approximation.
export const CODE_TOKENS_PER_LOC = 120;
export const CHARS_PER_TOKEN = 4;

// Estimate the token budget for a codegen project.
//   inputTokens  - the prompt driving generation: the task description plus a
//     small constant for instructions/context when no --task is given.
//   outputTokens - the generated code: loc * CODE_TOKENS_PER_LOC.
// Both are returned so the caller can break the cost down by input vs output
// (they are usually priced differently per 1M).
export function estimateProjectTokens({ loc, task = "" }) {
  const locNum = Math.max(0, Number(loc) || 0);
  const taskChars = String(task).length;
  const promptTokens = Math.ceil(taskChars / CHARS_PER_TOKEN);
  // A floor on the instruction/context portion so a bare --loc with no --task
  // still accounts for the prompt that would precede the generated code.
  const instructionFloor = 256;
  const inputTokens = Math.max(instructionFloor, promptTokens);
  const outputTokens = locNum * CODE_TOKENS_PER_LOC;
  return { inputTokens, outputTokens, promptTokens, instructionFloor, loc: locNum };
}