// Contracts shared by the parser, the engine and the benchmark.
// Change these deliberately: every later milestone depends on them.

/** One file object as returned by GitHub's "list pull request files" endpoint. */
export type GitHubPrFile = {
  filename: string;
  status: 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';
  additions: number;
  deletions: number;
  changes?: number;
  patch?: string; // missing for binary files, very large diffs, pure renames
  previous_filename?: string;
};

export type Hunk = {
  newStart: number;
  newLines: number;
  header: string; // text after the second @@, e.g. "function total(items) {"
};

export type SkipReason = 'binary' | 'no-patch' | 'generated' | 'too-large' | 'budget';

export type ChangedFile = {
  path: string;
  previousPath?: string; // renames
  status: 'added' | 'modified' | 'removed' | 'renamed';
  hunks: Hunk[];
  addedLines: number[]; // new-file line numbers; the only commentable lines
  headContent?: string; // head version of the file, for context (filled in later)
  skipped?: { reason: SkipReason };
};

export type ParsedPatch = {
  hunks: Hunk[];
  addedLines: number[];
};

export type ParseOptions = {
  /** Skip a file whose patch is larger than this many bytes. */
  maxFileBytes?: number;
  /** Skip remaining files once the PR's total patch bytes pass this. */
  maxTotalBytes?: number;
};

// ---------- M3: review engine contracts ----------

export const SEVERITIES = ['high', 'medium', 'low'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CATEGORIES = [
  'correctness',
  'security',
  'error-handling',
  'performance',
  'maintainability',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** One review comment the bot may post. Always on an added line of the PR. */
export type Finding = {
  path: string;
  line: number;
  severity: Severity;
  category: Category;
  title: string; // short, one line
  body: string; // explanation and suggested fix, plain text
};

/** What the engine needs to review one pull request. */
export type ReviewInput = {
  title: string;
  body: string; // PR description: untrusted
  files: ChangedFile[]; // headContent should be filled for reviewable files
  repoFiles?: Record<string, string>; // whole repo at head, for imported modules
};

/** The only thing the engine knows about an AI model. */
export type CompletionRequest = { system: string; user: string };
export interface ReviewProvider {
  readonly name: string;
  complete(request: CompletionRequest): Promise<string>;
}

export type DropReason =
  | 'invalid'
  | 'unknown-file'
  | 'skipped-file'
  | 'not-added-line'
  | 'low-severity'
  | 'duplicate'
  | 'empty-after-sanitize'
  | 'over-limit';

export type DroppedFinding = { reason: DropReason; detail: string; raw: unknown };

export type GateOptions = {
  minSeverity?: Severity; // default 'medium'
  maxFindings?: number; // per PR, default 5
  maxPerFile?: number; // default 3
  duplicateWindow?: number; // lines, default 2
  maxBodyChars?: number; // default 800
};

export type ReviewResult = {
  findings: Finding[];
  dropped: DroppedFinding[];
  stats: {
    provider: string;
    filesReviewed: number;
    filesSkipped: number;
    candidates: number;
    kept: number;
    promptChars: number;
    durationMs: number;
  };
};
