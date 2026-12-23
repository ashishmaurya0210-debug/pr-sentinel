// Public surface of the engine. Adapters (CLI, eval, webhook worker) import from here.
export * from './types.js';
export { parsePatch } from './diff/parse-patch.js';
export { toChangedFiles } from './diff/to-changed-files.js';
export { buildFileContext, buildImportedSignatures } from './review/context.js';
export { buildPrompt, SYSTEM_PROMPT } from './review/prompt.js';
export { parseModelOutput } from './review/parse.js';
export { applyGate, sanitizeText, GATE_DEFAULTS } from './review/gate.js';
export { reviewPullRequest, type ReviewOptions } from './review/review.js';
