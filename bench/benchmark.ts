// Loads the frozen benchmark (cases, GitHub fixtures, head file contents, labels).
// Used by the eval harness (M4). Not part of the engine, so file I/O is fine here.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GitHubPrFile } from '../src/engine/types.js';

export type CaseKind = 'bug' | 'clean';

export type BenchCase = {
  id: string; // b1..b7 = seeded bug, c1..c3 = clean
  kind: CaseKind;
  pr: number;
  url: string;
  title: string;
  body: string;
  baseSha: string;
  headSha: string;
  files: string[];
};

export type Label = {
  id: string;
  case: string;
  path: string;
  line: number; // first new-file line of the bug
  endLine: number; // last line (same as line for one-line bugs)
  category: 'correctness' | 'security' | 'error-handling';
  severity: 'high' | 'medium' | 'low';
  description: string;
};

export type LoadedCase = BenchCase & {
  githubFiles: GitHubPrFile[];
  headContent: Record<string, string>; // path -> file at the PR head
  labels: Label[];
};

const BENCH_DIR = new URL('.', import.meta.url).pathname;

export function loadBenchmark(dir = BENCH_DIR): LoadedCase[] {
  const { cases } = JSON.parse(readFileSync(join(dir, 'cases.json'), 'utf8')) as {
    cases: BenchCase[];
  };
  const { labels } = JSON.parse(readFileSync(join(dir, 'labels.json'), 'utf8')) as {
    labels: Label[];
  };

  return cases.map((c) => {
    const caseDir = join(dir, 'fixtures', 'cases', c.id);
    const githubFiles = JSON.parse(
      readFileSync(join(caseDir, 'files.json'), 'utf8'),
    ) as GitHubPrFile[];
    const headContent: Record<string, string> = {};
    for (const path of c.files) {
      const file = join(caseDir, 'head', path);
      if (existsSync(file)) headContent[path] = readFileSync(file, 'utf8');
    }
    return { ...c, githubFiles, headContent, labels: labels.filter((l) => l.case === c.id) };
  });
}
