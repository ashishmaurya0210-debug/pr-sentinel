import type { GateOptions, ReviewInput, ReviewProvider, ReviewResult } from '../types.js';
import type { ContextOptions } from './context.js';
import { applyGate } from './gate.js';
import { parseModelOutput } from './parse.js';
import { buildPrompt } from './prompt.js';

export type ReviewOptions = { gate?: GateOptions; context?: ContextOptions };

/**
 * Reviews one pull request: prompt -> provider -> parse -> gate.
 * Pure apart from the provider call, so it can be tested with a fake provider.
 */
export async function reviewPullRequest(
  input: ReviewInput,
  provider: ReviewProvider,
  options: ReviewOptions = {},
): Promise<ReviewResult> {
  const started = Date.now();
  const reviewable = input.files.filter((f) => !f.skipped && f.addedLines.length > 0);
  const stats = {
    provider: provider.name,
    filesReviewed: reviewable.length,
    filesSkipped: input.files.filter((f) => f.skipped).length,
    candidates: 0,
    kept: 0,
    promptChars: 0,
    durationMs: 0,
  };

  // Nothing to review: don't spend a model call.
  if (reviewable.length === 0) {
    return { findings: [], dropped: [], stats: { ...stats, durationMs: Date.now() - started } };
  }

  const prompt = buildPrompt(input, options.context);
  stats.promptChars = prompt.system.length + prompt.user.length;

  const reply = await provider.complete(prompt);
  const parsed = parseModelOutput(reply);
  const gated = applyGate(parsed.candidates, input.files, options.gate);

  return {
    findings: gated.findings,
    dropped: [...parsed.dropped, ...gated.dropped],
    stats: {
      ...stats,
      candidates: parsed.candidates.length,
      kept: gated.findings.length,
      durationMs: Date.now() - started,
    },
  };
}
