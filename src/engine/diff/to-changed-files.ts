import type { ChangedFile, GitHubPrFile, ParseOptions, SkipReason } from '../types.js';
import { parsePatch } from './parse-patch.js';

export const DEFAULT_MAX_FILE_BYTES = 100_000;
export const DEFAULT_MAX_TOTAL_BYTES = 400_000;

// Rule 2: GitHub's seven statuses -> our four.
const STATUS_MAP: Record<GitHubPrFile['status'], ChangedFile['status']> = {
  added: 'added',
  removed: 'removed',
  modified: 'modified',
  renamed: 'renamed',
  copied: 'added',
  changed: 'modified',
  unchanged: 'modified',
};

const LOCKFILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'npm-shrinkwrap.json',
]);
const GENERATED_FOLDERS = new Set(['dist', 'build']);
const BINARY_EXTENSION =
  /\.(png|jpe?g|gif|webp|ico|bmp|svgz|pdf|zip|gz|tar|7z|woff2?|ttf|otf|eot|mp3|mp4|mov|wav|exe|dll|so|jar)$/i;

/** Rule 3.1: lockfiles, files inside a dist/ or build/ folder, minified files, source maps. */
export function isGenerated(path: string): boolean {
  const parts = path.split('/');
  const fileName = parts[parts.length - 1] ?? '';
  const folders = parts.slice(0, -1); // only folders, never the file name itself

  return (
    LOCKFILES.has(fileName) ||
    folders.some((folder) => GENERATED_FOLDERS.has(folder)) ||
    /\.min\.(js|css)$/.test(fileName) ||
    fileName.endsWith('.map')
  );
}

/** Rule 3.2: binary by extension, case-insensitive. */
export function isBinary(path: string): boolean {
  return BINARY_EXTENSION.test(path);
}

/** Size in bytes (not characters). TextEncoder keeps the engine free of Node-only APIs. */
export function byteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Turns GitHub's PR file list into ChangedFile objects.
 * - maps GitHub status to our four statuses
 * - skips (with a reason) generated, binary, patch-less, too-large and over-budget files
 * - parses the patch of every file that is kept
 * One output per input, same order.
 */
export function toChangedFiles(files: GitHubPrFile[], options: ParseOptions = {}): ChangedFile[] {
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES;
  let usedBytes = 0; // Rule 6: only parsed files count

  return files.map((file): ChangedFile => {
    // Rule 1: basic fields (previousPath only when present)
    const base: ChangedFile = {
      path: file.filename,
      status: STATUS_MAP[file.status],
      hunks: [],
      addedLines: [],
    };
    if (file.previous_filename !== undefined) base.previousPath = file.previous_filename;

    // Rule 4: a skipped file keeps empty hunks/addedLines and says why
    const skip = (reason: SkipReason): ChangedFile => ({ ...base, skipped: { reason } });

    // Rule 3: checks in order, first match wins
    if (isGenerated(file.filename)) return skip('generated');
    if (isBinary(file.filename)) return skip('binary');
    if (file.patch === undefined) return skip('no-patch');

    const size = byteSize(file.patch);
    if (size > maxFileBytes) return skip('too-large');
    if (usedBytes + size > maxTotalBytes) return skip('budget');

    // Rule 5: parse the kept file and charge it to the budget
    usedBytes += size;
    const { hunks, addedLines } = parsePatch(file.patch);
    return { ...base, hunks, addedLines };
  });
}
