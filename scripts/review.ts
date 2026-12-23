// Runs the review engine on one benchmark case.
//
//   npm run review -- --case b4             real provider from .env
//   npm run review -- --case b4 --dry-run   print the prompt, call nothing
//   npm run review -- --case b4 --fake      fake provider (demo of the pipeline)
//   npm run review -- --case b4 --json      machine-readable output
//   npm run review -- --list                list the cases
import { parseArgs } from 'node:util';
import { loadBenchmark, toReviewInput, type LoadedCase } from '../bench/benchmark.js';
import { config } from '../src/config.js';
import { buildPrompt, reviewPullRequest, SEVERITIES, type Severity } from '../src/engine/index.js';
import { createProvider, FakeProvider } from '../src/providers/index.js';

const { values } = parseArgs({
  options: {
    case: { type: 'string', short: 'c' },
    'dry-run': { type: 'boolean', default: false },
    fake: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
    'min-severity': { type: 'string' },
  },
});

/**
 * Demo reply for --fake: one finding on each label line (should be kept) plus one on an
 * unchanged line (should be dropped by the gate). It shows the pipeline, it is not a review.
 */
function fakeReply(c: LoadedCase): string {
  const findings = c.labels.map((l) => ({
    path: l.path,
    line: l.line,
    severity: l.severity,
    category: l.category,
    title: '[fake] finding at a label line',
    body: 'Fake provider output used to demonstrate the gate. See https://example.com @someone',
  }));
  findings.push({
    path: c.files[0] ?? 'unknown',
    line: 1,
    severity: 'high',
    category: 'correctness',
    title: '[fake] finding on an unchanged line',
    body: 'The gate should drop this one: line 1 is not an added line.',
  });
  return JSON.stringify({ findings });
}

async function main() {
  const cases = loadBenchmark();

  if (values.list || !values.case) {
    console.log('Cases:');
    for (const c of cases) console.log(`  ${c.id}  [${c.kind}]  #${c.pr}  ${c.title}`);
    if (!values.list)
      console.log('\nUsage: npm run review -- --case <id> [--dry-run | --fake] [--json]');
    return;
  }

  const c = cases.find((x) => x.id === values.case);
  if (!c) throw new Error(`unknown case "${values.case}". Try --list.`);
  const input = toReviewInput(c);

  if (values['dry-run']) {
    const prompt = buildPrompt(input);
    console.log('=== SYSTEM ===\n' + prompt.system + '\n\n=== USER ===\n' + prompt.user);
    console.error(`\n(${prompt.system.length + prompt.user.length} characters, no model called)`);
    return;
  }

  const minSeverity = values['min-severity'] as Severity | undefined;
  if (minSeverity && !(SEVERITIES as readonly string[]).includes(minSeverity)) {
    throw new Error(`--min-severity must be one of ${SEVERITIES.join(', ')}`);
  }

  const provider = values.fake ? new FakeProvider(fakeReply(c)) : createProvider(config.llm);
  const result = await reviewPullRequest(
    input,
    provider,
    minSeverity ? { gate: { minSeverity } } : {},
  );

  if (values.json) {
    console.log(JSON.stringify({ case: c.id, ...result }, null, 2));
    return;
  }

  console.log(`Case ${c.id} (#${c.pr}): ${c.title}`);
  console.log(
    `Provider: ${result.stats.provider}  |  ${result.stats.durationMs} ms  |  prompt ${result.stats.promptChars} chars`,
  );
  console.log(
    `Files: ${result.stats.filesReviewed} reviewed, ${result.stats.filesSkipped} skipped`,
  );
  console.log(
    `\nFindings (${result.findings.length} kept of ${result.stats.candidates} candidates):`,
  );
  if (result.findings.length === 0) console.log('  (none)');
  for (const f of result.findings) {
    console.log(`\n  ${f.path}:${f.line}  [${f.severity} / ${f.category}]  ${f.title}`);
    for (const line of f.body.split('\n')) console.log(`    ${line}`);
  }
  if (result.dropped.length > 0) {
    console.log(`\nDropped (${result.dropped.length}):`);
    for (const d of result.dropped) console.log(`  - ${d.reason}: ${d.detail}`);
  }
}

main().catch((error: unknown) => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
