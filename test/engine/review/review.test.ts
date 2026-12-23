import { describe, expect, it } from 'vitest';
import { loadBenchmark, toReviewInput } from '../../../bench/benchmark.js';
import { reviewPullRequest } from '../../../src/engine/review/review.js';
import { FakeProvider } from '../../../src/providers/fake.js';

const b4 = loadBenchmark().find((c) => c.id === 'b4');
if (!b4) throw new Error('b4 missing');

describe('reviewPullRequest (fake provider, real benchmark case b4)', () => {
  it('keeps a finding on the SQL line and drops one on an unchanged line', async () => {
    const reply = JSON.stringify({
      findings: [
        {
          path: 'app/src/users.ts',
          line: 27,
          severity: 'high',
          category: 'security',
          title: 'SQL injection',
          body: 'term is interpolated into SQL; bind it as a parameter.',
        },
        {
          path: 'app/src/users.ts',
          line: 12,
          severity: 'high',
          category: 'correctness',
          title: 'Existing code',
          body: 'Not part of this PR.',
        },
      ],
    });
    const provider = new FakeProvider(reply);
    const result = await reviewPullRequest(toReviewInput(b4), provider);

    expect(result.findings.map((f) => `${f.path}:${f.line}`)).toEqual(['app/src/users.ts:27']);
    expect(result.dropped.map((d) => d.reason)).toEqual(['not-added-line']);
    expect(result.stats).toMatchObject({
      provider: 'fake',
      filesReviewed: 1,
      candidates: 2,
      kept: 1,
    });
  });

  it('sends the prompt once, with the PR marked untrusted', async () => {
    const provider = new FakeProvider('{"findings":[]}');
    await reviewPullRequest(toReviewInput(b4), provider);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.user).toContain('<untrusted_pr>');
    expect(provider.calls[0]?.user).toContain("ILIKE '%${term}%'");
  });

  it('does not call the model when nothing is reviewable', async () => {
    const provider = new FakeProvider('{"findings":[]}');
    const input = {
      ...toReviewInput(b4),
      files: toReviewInput(b4).files.map((f) => ({
        ...f,
        skipped: { reason: 'generated' as const },
      })),
    };
    const result = await reviewPullRequest(input, provider);
    expect(provider.calls).toHaveLength(0);
    expect(result.findings).toEqual([]);
  });

  it('a garbage reply gives no findings, not a crash', async () => {
    const result = await reviewPullRequest(
      toReviewInput(b4),
      new FakeProvider('I think it is fine.'),
    );
    expect(result.findings).toEqual([]);
    expect(result.dropped[0]?.reason).toBe('invalid');
  });
});
