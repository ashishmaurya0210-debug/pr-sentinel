import { describe, expect, it } from 'vitest';
import {
  extractJson,
  parseModelOutput,
  validateFinding,
} from '../../../src/engine/review/parse.js';

const good = {
  path: 'src/a.ts',
  line: 3,
  severity: 'high',
  category: 'security',
  title: 'T',
  body: 'B',
};

describe('extractJson', () => {
  it.each([
    ['plain', JSON.stringify({ findings: [] })],
    ['fenced', '```json\n{"findings":[]}\n```'],
    ['with prose', 'Here is my review:\n{"findings":[]}\nThanks!'],
  ])('reads %s JSON', (_name, text) => {
    expect(extractJson(text)).toEqual({ findings: [] });
  });

  it('returns undefined for no JSON', () => {
    expect(extractJson('looks good to me')).toBeUndefined();
  });
});

describe('validateFinding', () => {
  it('accepts a good finding and normalises it', () => {
    expect(
      validateFinding({ ...good, path: './src/a.ts', line: '3', severity: 'HIGH', title: ' T ' }),
    ).toEqual(good);
  });

  it('maps an unknown category to correctness (scoring ignores category)', () => {
    expect(validateFinding({ ...good, category: 'logic' })).toMatchObject({
      category: 'correctness',
    });
  });

  it.each([
    ['not an object', 'x'],
    ['missing path', { ...good, path: '' }],
    ['line is not a positive integer', { ...good, line: 0 }],
    ['line is not a positive integer', { ...good, line: 2.5 }],
    ['unknown severity "critical"', { ...good, severity: 'critical' }],
    ['missing title', { ...good, title: '' }],
    ['missing body', { ...good, body: undefined }],
  ])('rejects: %s', (reason, raw) => {
    expect(validateFinding(raw)).toBe(reason);
  });
});

describe('parseModelOutput', () => {
  it('accepts {findings:[...]} or a bare array', () => {
    expect(parseModelOutput(JSON.stringify({ findings: [good] })).candidates).toEqual([good]);
    expect(parseModelOutput(JSON.stringify([good])).candidates).toEqual([good]);
  });

  it('keeps valid items and reports invalid ones', () => {
    const r = parseModelOutput(JSON.stringify({ findings: [good, { ...good, line: -1 }] }));
    expect(r.candidates).toHaveLength(1);
    expect(r.dropped).toEqual([
      { reason: 'invalid', detail: 'line is not a positive integer', raw: { ...good, line: -1 } },
    ]);
  });

  it('a non-JSON reply produces no findings and one invalid entry', () => {
    const r = parseModelOutput('LGTM!');
    expect(r.candidates).toEqual([]);
    expect(r.dropped[0]?.reason).toBe('invalid');
  });
});
