import { describe, expect, it } from 'vitest';
import { toChangedFiles } from '../../src/engine/diff/to-changed-files.js';
import type { GitHubPrFile } from '../../src/engine/types.js';

const file = (over: Partial<GitHubPrFile> & Pick<GitHubPrFile, 'filename'>): GitHubPrFile => ({
  status: 'modified',
  additions: 1,
  deletions: 0,
  patch: '@@ -1,1 +1,2 @@\n a\n+b',
  ...over,
});

// GitHub leaves `patch` out entirely (binary, huge, pure rename), so tests do the same.
const noPatch = (f: GitHubPrFile): GitHubPrFile => {
  const { patch: _omit, ...rest } = f;
  return rest;
};

describe('toChangedFiles', () => {
  it('modified file: parsed hunks and added lines', () => {
    const [f] = toChangedFiles([file({ filename: 'src/a.ts' })]);

    expect(f).toEqual({
      path: 'src/a.ts',
      status: 'modified',
      hunks: [{ newStart: 1, newLines: 2, header: '' }],
      addedLines: [2],
    });
  });

  it('renamed file keeps previousPath', () => {
    const [f] = toChangedFiles([
      file({ filename: 'src/new.ts', previous_filename: 'src/old.ts', status: 'renamed' }),
    ]);

    expect(f?.status).toBe('renamed');
    expect(f?.previousPath).toBe('src/old.ts');
    expect(f?.addedLines).toEqual([2]);
  });

  it('pure rename with no patch is skipped as no-patch', () => {
    const [f] = toChangedFiles([
      noPatch(file({ filename: 'b.ts', previous_filename: 'a.ts', status: 'renamed' })),
    ]);

    expect(f).toEqual({
      path: 'b.ts',
      previousPath: 'a.ts',
      status: 'renamed',
      hunks: [],
      addedLines: [],
      skipped: { reason: 'no-patch' },
    });
  });

  it('removed file has no commentable lines', () => {
    const [f] = toChangedFiles([
      file({ filename: 'old.ts', status: 'removed', patch: '@@ -1,2 +0,0 @@\n-a\n-b' }),
    ]);

    expect(f?.status).toBe('removed');
    expect(f?.addedLines).toEqual([]);
    expect(f?.skipped).toBeUndefined();
  });

  it.each([
    ['copied', 'added'],
    ['changed', 'modified'],
    ['unchanged', 'modified'],
    ['added', 'added'],
  ] as const)('maps GitHub status %s to %s', (github, ours) => {
    const [f] = toChangedFiles([file({ filename: 'x.ts', status: github })]);
    expect(f?.status).toBe(ours);
  });

  it.each([
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'apps/web/package-lock.json',
    'dist/index.js',
    'packages/ui/dist/button.js',
    'build/main.js',
    'public/vendor.min.js',
    'styles/site.min.css',
    'src/app.js.map',
  ])('skips generated file %s', (filename) => {
    const [f] = toChangedFiles([file({ filename })]);

    expect(f?.skipped).toEqual({ reason: 'generated' });
    expect(f?.hunks).toEqual([]);
    expect(f?.addedLines).toEqual([]);
  });

  it('does not treat "distance.ts" or "src/builder.ts" as generated', () => {
    const out = toChangedFiles([
      file({ filename: 'src/distance.ts' }),
      file({ filename: 'src/builder.ts' }),
    ]);
    expect(out.map((f) => f.skipped)).toEqual([undefined, undefined]);
  });

  it.each(['logo.png', 'docs/diagram.PNG', 'font.woff2', 'manual.pdf'])(
    'skips binary file %s, even when a patch is present',
    (filename) => {
      const [f] = toChangedFiles([file({ filename })]);
      expect(f?.skipped).toEqual({ reason: 'binary' });
    },
  );

  it('skips a file with no patch as no-patch', () => {
    const [f] = toChangedFiles([noPatch(file({ filename: 'huge.ts' }))]);
    expect(f?.skipped).toEqual({ reason: 'no-patch' });
  });

  it('skips a file whose patch is over maxFileBytes as too-large', () => {
    const big = '@@ -0,0 +1,1 @@\n+' + 'x'.repeat(200);
    const [f] = toChangedFiles([file({ filename: 'big.ts', patch: big })], { maxFileBytes: 100 });

    expect(f?.skipped).toEqual({ reason: 'too-large' });
  });

  it('skips files once the total patch budget would be exceeded, keeping earlier files', () => {
    const patch = '@@ -0,0 +1,1 @@\n+' + 'y'.repeat(40); // 57 bytes
    const out = toChangedFiles(
      [
        file({ filename: 'one.ts', patch }),
        file({ filename: 'two.ts', patch }),
        file({ filename: 'three.ts', patch }),
      ],
      { maxTotalBytes: 120 },
    );

    expect(out.map((f) => f.skipped?.reason)).toEqual([undefined, undefined, 'budget']);
  });

  it('skipped files do not use up the budget', () => {
    const patch = '@@ -0,0 +1,1 @@\n+' + 'z'.repeat(40); // 57 bytes
    const out = toChangedFiles(
      [
        file({ filename: 'package-lock.json', patch }),
        file({ filename: 'a.ts', patch }),
        file({ filename: 'b.ts', patch }),
      ],
      { maxTotalBytes: 120 },
    );

    expect(out.map((f) => f.skipped?.reason)).toEqual(['generated', undefined, undefined]);
  });

  it('keeps the input order and one output per input file', () => {
    const out = toChangedFiles([
      file({ filename: 'z.ts' }),
      file({ filename: 'logo.png' }),
      file({ filename: 'a.ts' }),
    ]);
    expect(out.map((f) => f.path)).toEqual(['z.ts', 'logo.png', 'a.ts']);
  });
});
