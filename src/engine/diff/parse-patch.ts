import type { ParsedPatch } from '../types.js';

/**
 * Parses one file's `patch` string (starts at "@@", no ---/+++ headers).
 * Tracks the new-file line number and returns every added line.
 * Throws if a hunk's line counts don't match its header.
 */
export function parsePatch(patch: string): ParsedPatch {
  // TODO(M1): your implementation
  void patch;
  throw new Error('parsePatch: not implemented');
}
