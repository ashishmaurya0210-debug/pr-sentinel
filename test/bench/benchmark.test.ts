import { describe, expect, it } from 'vitest';
import { loadBenchmark } from '../../bench/benchmark.js';
import { toChangedFiles } from '../../src/engine/diff/to-changed-files.js';

// Guards the benchmark itself: if a fixture or label is wrong, eval numbers mean nothing.
const cases = loadBenchmark();

describe('benchmark integrity', () => {
  it('has 10 cases: 7 seeded bugs and 3 clean', () => {
    expect(cases).toHaveLength(10);
    expect(cases.filter((c) => c.kind === 'bug')).toHaveLength(7);
    expect(cases.filter((c) => c.kind === 'clean')).toHaveLength(3);
  });

  it('b2 context can see that getUser is async (imported file is in the snapshot)', () => {
    const b2 = cases.find((c) => c.id === 'b2');
    expect(b2?.repoFiles['app/src/users.ts']).toMatch(/export async function getUser/);
  });

  it('repo snapshots contain every changed file', () => {
    for (const c of cases) {
      for (const path of c.files) expect(c.repoFiles[path]).toBeDefined();
    }
  });

  it('label ids are unique', () => {
    const ids = cases.flatMap((c) => c.labels.map((l) => l.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(cases.map((c) => [c.id, c] as const))(
    '%s: bug cases have labels, clean cases have none',
    (_id, c) => {
      if (c.kind === 'bug') expect(c.labels.length).toBeGreaterThan(0);
      else expect(c.labels).toEqual([]);
    },
  );

  it.each(cases.map((c) => [c.id, c] as const))(
    '%s: every file parses and has head content',
    (_id, c) => {
      const files = toChangedFiles(c.githubFiles);
      expect(files.map((f) => f.path)).toEqual(c.files);
      for (const f of files) {
        if (f.status !== 'removed') expect(c.headContent[f.path]).toBeDefined();
      }
    },
  );

  it.each(cases.map((c) => [c.id, c] as const))(
    '%s: parser line numbers match the real file at the PR head',
    (_id, c) => {
      for (const gh of c.githubFiles) {
        if (!gh.patch) continue;
        const added = gh.patch
          .split(/\r?\n/)
          .filter((l) => l.startsWith('+'))
          .map((l) => l.slice(1));
        const [file] = toChangedFiles([gh]);
        const headLines = (c.headContent[gh.filename] ?? '').split('\n');
        const atNumbers = (file?.addedLines ?? []).map((n) => headLines[n - 1]);
        expect(atNumbers).toEqual(added);
      }
    },
  );

  it.each(cases.flatMap((c) => c.labels.map((l) => [l.id, c, l] as const)))(
    '%s: label lines are added lines in that file',
    (_id, c, label) => {
      const [file] = toChangedFiles(c.githubFiles.filter((f) => f.filename === label.path));
      expect(file).toBeDefined();
      expect(label.endLine).toBeGreaterThanOrEqual(label.line);
      for (let n = label.line; n <= label.endLine; n++) {
        expect(file?.addedLines).toContain(n);
      }
    },
  );
});
