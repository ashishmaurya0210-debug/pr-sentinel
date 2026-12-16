import type { Hunk, ParsedPatch } from '../types.js';

// @@ -oldStart[,oldCount] +newStart[,newCount] @@ optional label
const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

/**
 * Parses one file's `patch` string (starts at "@@", no ---/+++ headers).
 * Tracks the new-file line number and returns every added line.
 * Throws if a hunk's line counts don't match its header.
 */
export function parsePatch(patch: string): ParsedPatch {
  // Create hunks and addedLines arrays
  const hunks: Hunk[] = [];
  const addedLines: number[] = [];

  // If patch is empty: return both empty arrays
  if (patch === '') return { hunks, addedLines };

  // Split patch into lines (handles \n and \r\n)
  const lines = patch.split(/\r?\n/);

  // Remove trailing empty line if present (patch ended with a newline)
  if (lines[lines.length - 1] === '') lines.pop();

  // Initialize tracking variables
  let oldLeft = 0; // old-file lines this hunk still owes
  let newLeft = 0; // new-file lines this hunk still owes
  let newLine = 0; // current new-file line number
  let inHunk = false;

  // Validate a hunk: both counters must have reached exactly 0
  const validateHunk = () => {
    if (inHunk && (oldLeft !== 0 || newLeft !== 0)) {
      throw new Error(
        `Malformed hunk: header and lines don't match (old off by ${oldLeft}, new off by ${newLeft})`,
      );
    }
  };

  for (const line of lines) {
    const match = HUNK_HEADER.exec(line);

    // IF line is a hunk header
    if (match) {
      validateHunk(); // validate previous hunk

      // Extract header information (missing count means 1)
      const oldCount = match[2] === undefined ? 1 : Number(match[2]);
      const newStart = Number(match[3]);
      const newCount = match[4] === undefined ? 1 : Number(match[4]);
      const label = (match[5] ?? '').trim();

      // Initialize counters
      oldLeft = oldCount;
      newLeft = newCount;
      newLine = newStart;
      inHunk = true;

      // Save hunk information
      hunks.push({ newStart, newLines: newCount, header: label });
      continue;
    }

    // IF no hunk has started: throw
    if (!inHunk) {
      throw new Error(`Unexpected content before the first hunk header: "${line}"`);
    }

    if (line.startsWith('\\')) {
      // "\ No newline at end of file": ignore
      continue;
    } else if (line.startsWith('+')) {
      // Added line: save it, move new ruler
      addedLines.push(newLine);
      newLine++;
      newLeft--;
    } else if (line.startsWith('-')) {
      // Removed line: move old ruler only
      oldLeft--;
    } else if (line.startsWith(' ')) {
      // Context line: move both rulers
      newLine++;
      oldLeft--;
      newLeft--;
    } else {
      throw new Error(`Unexpected line inside hunk: "${line}"`);
    }
  }

  // Validate final hunk
  validateHunk();

  return { hunks, addedLines };
}