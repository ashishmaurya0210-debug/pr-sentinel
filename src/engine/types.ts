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
