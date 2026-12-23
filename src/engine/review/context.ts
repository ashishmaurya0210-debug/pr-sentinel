import type { ChangedFile } from '../types.js';

export type ContextOptions = {
  /** Unchanged lines shown above and below each hunk. */
  surroundingLines?: number;
  /** Hard cap on lines shown for one file. */
  maxLinesPerFile?: number;
};

const DEFAULTS = { surroundingLines: 15, maxLinesPerFile: 400 };

/**
 * Shows the AI the parts of a file around each change, with real line numbers.
 * Added lines are marked "+", so the model knows which lines it may comment on.
 *
 *   12 | + const totalPages = Math.max(1, Math.floor(items.length / size));
 *   13 |   const current = ...
 */
export function buildFileContext(file: ChangedFile, options: ContextOptions = {}): string {
  const { surroundingLines, maxLinesPerFile } = { ...DEFAULTS, ...options };
  const content = file.headContent ?? '';
  const lines = content.split('\n');
  if (content.endsWith('\n')) lines.pop(); // a final newline is not an extra line
  const added = new Set(file.addedLines);

  // One window per hunk, widened by surroundingLines, then merged where they overlap.
  const windows = file.hunks
    .filter((h) => h.newLines > 0)
    .map((h) => ({
      start: Math.max(1, h.newStart - surroundingLines),
      end: Math.min(lines.length, h.newStart + h.newLines - 1 + surroundingLines),
    }))
    .sort((a, b) => a.start - b.start);

  const merged: { start: number; end: number }[] = [];
  for (const w of windows) {
    const last = merged[merged.length - 1];
    if (last && w.start <= last.end + 1) last.end = Math.max(last.end, w.end);
    else merged.push({ ...w });
  }

  const width = String(lines.length).length;
  const out: string[] = [];
  let shown = 0;
  for (const w of merged) {
    if (out.length > 0) out.push('   ...');
    for (let n = w.start; n <= w.end; n++) {
      if (shown >= maxLinesPerFile) {
        out.push(`   ... (truncated after ${maxLinesPerFile} lines)`);
        return out.join('\n');
      }
      const marker = added.has(n) ? '+' : ' ';
      out.push(`${String(n).padStart(width)} | ${marker} ${lines[n - 1] ?? ''}`);
      shown++;
    }
  }
  return out.join('\n');
}

const IMPORT_FROM = /^\s*import\s[^'"]*from\s+['"](\.{1,2}\/[^'"]+)['"]/gm;
const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.js'];

function resolveRelative(
  fromPath: string,
  spec: string,
  repoFiles: Record<string, string>,
): string | undefined {
  const dir = fromPath.split('/').slice(0, -1);
  for (const part of spec.split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') dir.pop();
    else dir.push(part);
  }
  const base = dir.join('/').replace(/\.js$/, '');
  for (const ext of EXTENSIONS) {
    if (repoFiles[base + ext] !== undefined) return base + ext;
  }
  return undefined;
}

/**
 * For files the change imports (relative imports only), returns their exported
 * declarations, so the model can see signatures it would otherwise have to guess,
 * e.g. that getUser is async.
 */
export function buildImportedSignatures(
  file: ChangedFile,
  repoFiles: Record<string, string>,
  changedPaths: Set<string>,
): { path: string; signatures: string }[] {
  const source = file.headContent ?? '';
  const result: { path: string; signatures: string }[] = [];
  const seen = new Set<string>();
  for (const match of source.matchAll(IMPORT_FROM)) {
    const spec = match[1];
    if (!spec) continue;
    const target = resolveRelative(file.path, spec, repoFiles);
    if (!target || seen.has(target) || changedPaths.has(target)) continue;
    seen.add(target);
    const signatures = exportedSignatures(repoFiles[target] ?? '');
    if (signatures) result.push({ path: target, signatures });
  }
  return result;
}

/** Keeps export lines plus the fields of exported interfaces/types (short ones). */
export function exportedSignatures(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (!line.startsWith('export ')) continue;
    const isBlockType = /^export (interface|type)\b/.test(line) && line.trimEnd().endsWith('{');
    if (!isBlockType) {
      out.push(line.replace(/\s*\{\s*$/, ''));
      continue;
    }
    // copy a short interface/type body
    let j = i;
    while (j < lines.length && j - i < 15) {
      out.push(lines[j] ?? '');
      if ((lines[j] ?? '').startsWith('}')) break;
      j++;
    }
    i = j;
  }
  return out.join('\n');
}
