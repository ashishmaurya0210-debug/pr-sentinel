import type { ChangedFile, GitHubPrFile, ParseOptions } from '../types.js';

export const DEFAULT_MAX_FILE_BYTES = 100_000;
export const DEFAULT_MAX_TOTAL_BYTES = 400_000;

/**
 * Turns GitHub's PR file list into ChangedFile objects.
 * - maps GitHub status to our four statuses
 * - skips (with a reason) binary, generated, patch-less, too-large and over-budget files
 * - parses the patch of every file that is kept
 */
export function toChangedFiles(files: GitHubPrFile[], options: ParseOptions = {}): ChangedFile[] {
  // TODO(M1): your implementation
  void files;
  void options;
  throw new Error('toChangedFiles: not implemented');
}
