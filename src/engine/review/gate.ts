import type { ChangedFile, DroppedFinding, Finding, GateOptions, Severity } from '../types.js';

const RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1 };

export const GATE_DEFAULTS: Required<GateOptions> = {
  minSeverity: 'medium',
  maxFindings: 5,
  maxPerFile: 3,
  duplicateWindow: 2,
  maxBodyChars: 800,
};

/** Removes things a bot comment must never contain: links, @mentions (pings), HTML. */
export function sanitizeText(text: string, maxChars: number): string {
  const cleaned = text
    .replace(/<[^>]*>/g, '') // HTML tags
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown links/images -> their text
    .replace(/\b(?:https?|ftp):\/\/\S+/gi, '[link removed]')
    .replace(/\bwww\.\S+/gi, '[link removed]')
    .replace(/(^|[^\w`])@([A-Za-z0-9][A-Za-z0-9-]*)/g, '$1$2') // "@user" -> "user"
    .replace(/[ \t]+\n/g, '\n')
    .trim();
  return cleaned.length > maxChars ? `${cleaned.slice(0, maxChars - 1).trimEnd()}…` : cleaned;
}

/**
 * The deterministic gate: the only thing that decides what may be posted.
 * Rules run in order; every rejected candidate keeps a reason.
 */
export function applyGate(
  candidates: Finding[],
  files: ChangedFile[],
  options: GateOptions = {},
): { findings: Finding[]; dropped: DroppedFinding[] } {
  const opts = { ...GATE_DEFAULTS, ...options };
  const byPath = new Map(files.map((f) => [f.path, f]));
  const fileOrder = new Map(files.map((f, i) => [f.path, i]));
  const dropped: DroppedFinding[] = [];
  const drop = (reason: DroppedFinding['reason'], detail: string, raw: Finding) =>
    dropped.push({ reason, detail, raw });

  // 1-5: per-finding checks
  const valid: Finding[] = [];
  for (const c of candidates) {
    const file = byPath.get(c.path);
    if (!file) {
      drop('unknown-file', `${c.path} is not in this PR`, c);
      continue;
    }
    if (file.skipped) {
      drop('skipped-file', `${c.path} was skipped (${file.skipped.reason})`, c);
      continue;
    }
    if (!file.addedLines.includes(c.line)) {
      drop('not-added-line', `${c.path}:${c.line} is not an added line`, c);
      continue;
    }
    if (RANK[c.severity] < RANK[opts.minSeverity]) {
      drop('low-severity', `${c.severity} is below ${opts.minSeverity}`, c);
      continue;
    }
    const title = sanitizeText(c.title, 120).split('\n')[0] ?? '';
    const body = sanitizeText(c.body, opts.maxBodyChars);
    if (title === '' || body === '') {
      drop('empty-after-sanitize', 'nothing left after removing links/HTML', c);
      continue;
    }
    valid.push({ ...c, title, body });
  }

  // Most severe first, then file order, then line: decides which duplicate/limit survivors win.
  valid.sort(
    (a, b) =>
      RANK[b.severity] - RANK[a.severity] ||
      (fileOrder.get(a.path) ?? 0) - (fileOrder.get(b.path) ?? 0) ||
      a.line - b.line,
  );

  // 6: duplicates (same file and category, within the window)
  const unique: Finding[] = [];
  for (const f of valid) {
    const twin = unique.find(
      (u) =>
        u.path === f.path &&
        u.category === f.category &&
        Math.abs(u.line - f.line) <= opts.duplicateWindow,
    );
    if (twin) drop('duplicate', `same issue as ${twin.path}:${twin.line}`, f);
    else unique.push(f);
  }

  // 7: limits per file and per PR
  const findings: Finding[] = [];
  const perFile = new Map<string, number>();
  for (const f of unique) {
    const count = perFile.get(f.path) ?? 0;
    if (count >= opts.maxPerFile) {
      drop('over-limit', `more than ${opts.maxPerFile} findings in ${f.path}`, f);
      continue;
    }
    if (findings.length >= opts.maxFindings) {
      drop('over-limit', `more than ${opts.maxFindings} findings in this PR`, f);
      continue;
    }
    perFile.set(f.path, count + 1);
    findings.push(f);
  }

  // Post in reading order.
  findings.sort(
    (a, b) => (fileOrder.get(a.path) ?? 0) - (fileOrder.get(b.path) ?? 0) || a.line - b.line,
  );
  return { findings, dropped };
}
