// Loads the frozen benchmark (cases, GitHub fixtures, head file contents, labels).
// Used by the eval harness (M4). Not part of the engine, so file I/O is fine here.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toChangedFiles } from '../src/engine/diff/to-changed-files.js';
import type { GitHubPrFile, ReviewInput } from '../src/engine/types.js';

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
  /** Changed files at the PR head (path -> content). */
  headContent: Record<string, string>;
  /** Every file in the repo at the PR head, so context can include imported modules. */
  repoFiles: Record<string, string>;
  labels: Label[];
};

// fileURLToPath (not URL.pathname) so Windows paths and spaces work.
const BENCH_DIR = fileURLToPath(new URL('.', import.meta.url));

// Read text with LF line endings, whatever the checkout uses, so line numbers stay stable.
const readText = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

function readTree(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else out[relative(root, full).split(sep).join('/')] = readText(full);
    }
  };
  walk(root);
  return out;
}

export function loadBenchmark(dir = BENCH_DIR): LoadedCase[] {
  const { cases } = JSON.parse(readText(join(dir, 'cases.json'))) as {
    cases: BenchCase[];
  };
  const { labels } = JSON.parse(readText(join(dir, 'labels.json'))) as {
    labels: Label[];
  };

  return cases.map((c) => {
    const caseDir = join(dir, 'fixtures', 'cases', c.id);
    const githubFiles = JSON.parse(readText(join(caseDir, 'files.json'))) as GitHubPrFile[];
    const repoFiles = readTree(join(caseDir, 'repo'));
    const headContent: Record<string, string> = {};
    for (const path of c.files) {
      const content = repoFiles[path];
      if (content !== undefined) headContent[path] = content;
    }
    return {
      ...c,
      githubFiles,
      headContent,
      repoFiles,
      labels: labels.filter((l) => l.case === c.id),
    };
  });
}

/** Engine input for a case: parsed files with head content, plus the repo snapshot. */
export function toReviewInput(c: LoadedCase): ReviewInput {
  const files = toChangedFiles(c.githubFiles).map((f) => {
    const headContent = c.headContent[f.path];
    return headContent === undefined ? f : { ...f, headContent };
  });
  return { title: c.title, body: c.body, files, repoFiles: c.repoFiles };
}
