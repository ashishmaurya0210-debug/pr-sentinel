import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toChangedFiles } from '../../src/engine/diff/to-changed-files.js';
import type { ChangedFile, GitHubPrFile } from '../../src/engine/types.js';

// Real GitHub response for the PR made by scripts/make-edge-case-pr.sh.
// Skipped until you have run that script and the fixture exists.
const FIXTURE = 'bench/fixtures/raw/sandbox-edge-cases.json';

const hasFixture = existsSync(FIXTURE);

describe.skipIf(!hasFixture)('real GitHub fixture: sandbox edge cases', () => {
  // Vitest still runs this body when skipped, so only read the file if it exists.
  // Parse lazily, inside each test, so an unfinished toChangedFiles fails tests, not the whole file.
  let cache: Map<string, ChangedFile> | undefined;
  const all = () => {
    if (!cache) {
      const files = JSON.parse(readFileSync(FIXTURE, 'utf8')) as GitHubPrFile[];
      cache = new Map(toChangedFiles(files).map((f) => [f.path, f]));
    }
    return cache;
  };
  const byPath = { keys: () => all().keys() };
  const get = (path: string) => {
    const f = all().get(path);
    if (!f) throw new Error(`fixture has no file ${path}`);
    return f;
  };

  it('has all 8 files', () => {
    expect([...byPath.keys()].sort()).toEqual([
      'assets/logo.png',
      'package-lock.json',
      'src/cart.js',
      'src/helpers.js',
      'src/new-file.js',
      'src/new-name.js',
      'src/no-newline.js',
      'src/to-delete.js',
    ]);
  });

  // Hand-checked line numbers: see the M1 notes for how each was counted.
  it('cart.js: two hunks, added lines 4, 30, 31', () => {
    const f = get('src/cart.js');
    expect(f.status).toBe('modified');
    expect(f.hunks.map((h) => [h.newStart, h.newLines])).toEqual([
      [1, 7],
      [27, 7],
    ]);
    expect(f.addedLines).toEqual([4, 30, 31]);
  });

  it('helpers.js: rename with an edit keeps previousPath and parses the patch', () => {
    const f = get('src/helpers.js');
    expect(f.status).toBe('renamed');
    expect(f.previousPath).toBe('src/utils.js');
    expect(f.addedLines).toEqual([6]);
  });

  it('new-name.js: pure rename has no patch', () => {
    const f = get('src/new-name.js');
    expect(f.status).toBe('renamed');
    expect(f.previousPath).toBe('src/old-name.js');
    expect(f.skipped).toEqual({ reason: 'no-patch' });
  });

  it('new-file.js: every line added', () => {
    expect(get('src/new-file.js').addedLines).toEqual([1, 2, 3]);
  });

  it('no-newline.js: the "\\ No newline" marker does not shift line 2', () => {
    expect(get('src/no-newline.js').addedLines).toEqual([2]);
  });

  it('to-delete.js: removed, nothing commentable', () => {
    const f = get('src/to-delete.js');
    expect(f.status).toBe('removed');
    expect(f.addedLines).toEqual([]);
  });

  it('logo.png is binary and package-lock.json is generated', () => {
    expect(get('assets/logo.png').skipped).toEqual({ reason: 'binary' });
    expect(get('package-lock.json').skipped).toEqual({ reason: 'generated' });
  });
});
