import { describe, expect, it } from 'vitest';
import { parsePatch } from '../../src/engine/diff/parse-patch.js';

// Patches are built line by line so every space and prefix is visible.
const p = (...lines: string[]) => lines.join('\n');

describe('parsePatch', () => {
  it('single hunk: tracks new-file numbers through context, removed and added lines', () => {
    const patch = p(
      '@@ -10,4 +10,5 @@ function total(items) {',
      '   let sum = 0;',
      '-  for (let i = 0; i <= items.length; i++) {',
      '+  for (let i = 0; i < items.length; i++) {',
      '+    if (!items[i]) continue;',
      '     sum += items[i].price;',
      '   }',
    );

    expect(parsePatch(patch)).toEqual({
      hunks: [{ newStart: 10, newLines: 5, header: 'function total(items) {' }],
      addedLines: [11, 12],
    });
  });

  it('several hunks: each hunk restarts the counter at its own newStart', () => {
    const patch = p(
      '@@ -1,3 +1,4 @@',
      ' import a from "a";',
      '+import b from "b";',
      ' ',
      ' const x = 1;',
      '@@ -20,3 +21,3 @@ export function run() {',
      '   start();',
      '-  stop()',
      '+  stop();',
      '   done();',
    );

    expect(parsePatch(patch)).toEqual({
      hunks: [
        { newStart: 1, newLines: 4, header: '' },
        { newStart: 21, newLines: 3, header: 'export function run() {' },
      ],
      addedLines: [2, 22],
    });
  });

  it('new file: every line is added, starting at 1', () => {
    const patch = p('@@ -0,0 +1,3 @@', '+line one', '+line two', '+line three');

    expect(parsePatch(patch)).toEqual({
      hunks: [{ newStart: 1, newLines: 3, header: '' }],
      addedLines: [1, 2, 3],
    });
  });

  it('deleted file: nothing is commentable', () => {
    const patch = p('@@ -1,2 +0,0 @@', '-gone', '-also gone');

    expect(parsePatch(patch)).toEqual({
      hunks: [{ newStart: 0, newLines: 0, header: '' }],
      addedLines: [],
    });
  });

  it('missing count in header means a length of 1', () => {
    const patch = p('@@ -5 +5 @@', '-old', '+new');

    expect(parsePatch(patch)).toEqual({
      hunks: [{ newStart: 5, newLines: 1, header: '' }],
      addedLines: [5],
    });
  });

  it('"\\ No newline at end of file" moves neither counter', () => {
    const patch = p(
      '@@ -1,2 +1,2 @@',
      ' first',
      '-second',
      '\\ No newline at end of file',
      '+second, fixed',
      '\\ No newline at end of file',
    );

    expect(parsePatch(patch).addedLines).toEqual([2]);
  });

  it('a removed line that starts with "--" is just a removed line (no file headers in patch)', () => {
    const patch = p('@@ -1,2 +1,2 @@', ' keep', '---flag', '+--flag=true');

    expect(parsePatch(patch).addedLines).toEqual([2]);
  });

  it('an added line that starts with "++" is just an added line', () => {
    const patch = p('@@ -1,1 +1,2 @@', ' let i = 0;', '++++i;');

    expect(parsePatch(patch).addedLines).toEqual([2]);
  });

  it('handles Windows line endings', () => {
    const patch = ['@@ -0,0 +1,2 @@', '+a', '+b'].join('\r\n');

    expect(parsePatch(patch).addedLines).toEqual([1, 2]);
  });

  it('ignores a trailing newline at the end of the patch string', () => {
    const patch = p('@@ -0,0 +1,1 @@', '+only line', '');

    expect(parsePatch(patch)).toEqual({
      hunks: [{ newStart: 1, newLines: 1, header: '' }],
      addedLines: [1],
    });
  });

  it('empty patch gives no hunks and no added lines', () => {
    expect(parsePatch('')).toEqual({ hunks: [], addedLines: [] });
  });

  it('throws when a hunk has fewer lines than its header promises', () => {
    const patch = p('@@ -0,0 +1,3 @@', '+a', '+b');

    expect(() => parsePatch(patch)).toThrow(/hunk/i);
  });

  it('throws when a hunk has more lines than its header promises', () => {
    const patch = p('@@ -1,1 +1,1 @@', ' a', '+b');

    expect(() => parsePatch(patch)).toThrow(/hunk/i);
  });

  it('throws on content before the first hunk header', () => {
    const patch = p('+orphan', '@@ -0,0 +1,1 @@', '+a');

    expect(() => parsePatch(patch)).toThrow();
  });
});
