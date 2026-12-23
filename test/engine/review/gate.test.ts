import { describe, expect, it } from 'vitest';
import { applyGate, sanitizeText } from '../../../src/engine/review/gate.js';
import type { ChangedFile, Finding } from '../../../src/engine/types.js';

const files: ChangedFile[] = [
  { path: 'a.ts', status: 'modified', hunks: [], addedLines: [10, 11, 12, 13, 20, 30, 40, 50] },
  { path: 'b.ts', status: 'added', hunks: [], addedLines: [1, 2, 3] },
  {
    path: 'package-lock.json',
    status: 'modified',
    hunks: [],
    addedLines: [],
    skipped: { reason: 'generated' },
  },
];
const f = (over: Partial<Finding> = {}): Finding => ({
  path: 'a.ts',
  line: 10,
  severity: 'high',
  category: 'correctness',
  title: 'Title',
  body: 'Body',
  ...over,
});
const reasons = (r: ReturnType<typeof applyGate>) => r.dropped.map((d) => d.reason);

describe('applyGate', () => {
  it('keeps a valid finding on an added line', () => {
    expect(applyGate([f()], files).findings).toEqual([f()]);
  });

  it('drops findings for files not in the PR, or skipped', () => {
    const r = applyGate([f({ path: 'nope.ts' }), f({ path: 'package-lock.json', line: 1 })], files);
    expect(r.findings).toEqual([]);
    expect(reasons(r)).toEqual(['unknown-file', 'skipped-file']);
  });

  it('drops findings on lines that were not added (GitHub would reject them)', () => {
    const r = applyGate([f({ line: 15 })], files);
    expect(reasons(r)).toEqual(['not-added-line']);
  });

  it('drops findings below the minimum severity (default medium)', () => {
    expect(reasons(applyGate([f({ severity: 'low' })], files))).toEqual(['low-severity']);
    expect(
      applyGate([f({ severity: 'low' })], files, { minSeverity: 'low' }).findings,
    ).toHaveLength(1);
  });

  it('drops duplicates within 2 lines in the same category, keeping the more severe one', () => {
    const r = applyGate(
      [f({ line: 12, severity: 'medium' }), f({ line: 10 }), f({ line: 13, category: 'security' })],
      files,
    );
    expect(r.findings.map((x) => [x.line, x.severity, x.category])).toEqual([
      [10, 'high', 'correctness'],
      [13, 'high', 'security'],
    ]);
    expect(reasons(r)).toEqual(['duplicate']);
  });

  it('caps findings per file (3) and per PR (5), keeping the most severe', () => {
    const many = [
      f({ line: 10, severity: 'medium' }),
      f({ line: 20 }),
      f({ line: 30 }),
      f({ line: 40 }),
      f({ line: 50, severity: 'medium' }),
      f({ path: 'b.ts', line: 1 }),
      f({ path: 'b.ts', line: 3, category: 'security' }),
    ];
    const r = applyGate(many, files);
    expect(r.findings).toHaveLength(5);
    expect(r.findings.filter((x) => x.path === 'a.ts')).toHaveLength(3);
    expect(r.findings.every((x) => x.severity === 'high')).toBe(true);
    expect(reasons(r)).toEqual(['over-limit', 'over-limit']);
  });

  it('returns findings in reading order (file, then line)', () => {
    const r = applyGate(
      [f({ path: 'b.ts', line: 2 }), f({ line: 30 }), f({ line: 20, severity: 'medium' })],
      files,
    );
    expect(r.findings.map((x) => `${x.path}:${x.line}`)).toEqual(['a.ts:20', 'a.ts:30', 'b.ts:2']);
  });

  it('cleans links, mentions and HTML from the text', () => {
    const r = applyGate(
      [
        f({
          title: '<b>Bug</b> @alice',
          body: 'See https://evil.example/x and [docs](https://x.y).',
        }),
      ],
      files,
    );
    expect(r.findings[0]?.title).toBe('Bug alice');
    expect(r.findings[0]?.body).toBe('See [link removed] and docs.');
  });

  it('drops a finding that is empty after cleaning', () => {
    expect(reasons(applyGate([f({ body: '<img src=x>' })], files))).toEqual([
      'empty-after-sanitize',
    ]);
  });
});

describe('sanitizeText', () => {
  it('keeps code-like @ in backticks and emails alone', () => {
    expect(sanitizeText('use `@Injectable` or mail a@b.com', 100)).toBe(
      'use `@Injectable` or mail a@b.com',
    );
  });

  it('truncates long text', () => {
    expect(sanitizeText('x'.repeat(50), 10)).toBe('xxxxxxxxx…');
  });
});
