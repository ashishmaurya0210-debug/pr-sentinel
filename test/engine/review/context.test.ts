import { describe, expect, it } from 'vitest';
import { loadBenchmark, toReviewInput } from '../../../bench/benchmark.js';
import {
  buildFileContext,
  buildImportedSignatures,
  exportedSignatures,
} from '../../../src/engine/review/context.js';
import type { ChangedFile } from '../../../src/engine/types.js';

const content = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join('\n') + '\n';
const file = (over: Partial<ChangedFile> = {}): ChangedFile => ({
  path: 'src/a.ts',
  status: 'modified',
  hunks: [{ newStart: 30, newLines: 2, header: '' }],
  addedLines: [30],
  headContent: content,
  ...over,
});

describe('buildFileContext', () => {
  it('shows real line numbers and marks only added lines with +', () => {
    const out = buildFileContext(file(), { surroundingLines: 1 });
    expect(out.split('\n')).toEqual([
      '29 |   line 29',
      '30 | + line 30',
      '31 |   line 31',
      '32 |   line 32',
    ]);
  });

  it('merges overlapping hunk windows and separates distant ones with ...', () => {
    const f = file({
      hunks: [
        { newStart: 5, newLines: 1, header: '' },
        { newStart: 8, newLines: 1, header: '' },
        { newStart: 50, newLines: 1, header: '' },
      ],
      addedLines: [5, 8, 50],
    });
    const out = buildFileContext(f, { surroundingLines: 2 });
    expect(out.match(/\.\.\./g)).toHaveLength(1);
    expect(out).toContain(' 3 |   line 3');
    expect(out).toContain('10 |   line 10');
    expect(out).toContain('50 | + line 50');
  });

  it('does not show a phantom line for the final newline', () => {
    const out = buildFileContext(
      file({ hunks: [{ newStart: 60, newLines: 1, header: '' }], addedLines: [60] }),
    );
    expect(out.trim().split('\n').pop()).toBe('60 | + line 60');
  });

  it('caps very long context', () => {
    const f = file({ hunks: [{ newStart: 1, newLines: 60, header: '' }] });
    const out = buildFileContext(f, { maxLinesPerFile: 10 });
    expect(out).toContain('truncated after 10 lines');
    expect(out.split('\n')).toHaveLength(11);
  });
});

describe('imported signatures', () => {
  it('keeps export lines and short interface bodies, not function bodies', () => {
    const sig = exportedSignatures(
      'const x = 1;\nexport interface A {\n  id: string;\n}\nexport async function f(a: A): Promise<A> {\n  return a;\n}\n',
    );
    expect(sig).toBe(
      'export interface A {\n  id: string;\n}\nexport async function f(a: A): Promise<A>',
    );
  });

  it('b2: shows that getUser is async (the key to the seeded bug)', () => {
    const b2 = loadBenchmark().find((c) => c.id === 'b2');
    if (!b2) throw new Error('b2 missing');
    const input = toReviewInput(b2);
    const checkout = input.files.find((f) => f.path === 'app/src/checkout.ts');
    if (!checkout) throw new Error('checkout.ts missing');
    const deps = buildImportedSignatures(
      checkout,
      b2.repoFiles,
      new Set(input.files.map((f) => f.path)),
    );
    expect(deps.map((d) => d.path)).toEqual([
      'app/src/db.ts',
      'app/src/orders.ts',
      'app/src/users.ts',
    ]);
    expect(deps.find((d) => d.path === 'app/src/users.ts')?.signatures).toContain(
      'export async function getUser(db: Db, id: string): Promise<User | null>',
    );
  });

  it('skips imports that are themselves changed in the PR (already shown in full)', () => {
    const f = file({ headContent: "import { x } from './b';\n" });
    const deps = buildImportedSignatures(
      f,
      { 'src/b.ts': 'export const x = 1;\n' },
      new Set(['src/b.ts']),
    );
    expect(deps).toEqual([]);
  });
});
