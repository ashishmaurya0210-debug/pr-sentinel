import {
  CATEGORIES,
  SEVERITIES,
  type Category,
  type DroppedFinding,
  type Finding,
  type Severity,
} from '../types.js';

export type ParseResult = { candidates: Finding[]; dropped: DroppedFinding[] };

/** Finds the JSON in a model reply: plain, inside ``` fences, or surrounded by prose. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidates = [fenced?.[1], trimmed];
  const first = trimmed.search(/[[{]/);
  if (first >= 0) {
    const close = trimmed[first] === '{' ? '}' : ']';
    candidates.push(trimmed.slice(first, trimmed.lastIndexOf(close) + 1));
  }
  for (const c of candidates) {
    if (!c) continue;
    try {
      return JSON.parse(c);
    } catch {
      // try the next candidate
    }
  }
  return undefined;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks one raw item. Returns a Finding, or the reason it is unusable. */
export function validateFinding(raw: unknown): Finding | string {
  if (!isObject(raw)) return 'not an object';
  const { path, line, severity, category, title, body } = raw;
  if (typeof path !== 'string' || path.trim() === '') return 'missing path';
  const lineNumber = typeof line === 'string' ? Number(line) : line;
  if (typeof lineNumber !== 'number' || !Number.isInteger(lineNumber) || lineNumber < 1) {
    return 'line is not a positive integer';
  }
  const sev = typeof severity === 'string' ? severity.toLowerCase() : '';
  if (!(SEVERITIES as readonly string[]).includes(sev))
    return `unknown severity "${String(severity)}"`;
  const cat = typeof category === 'string' ? category.toLowerCase() : '';
  const finalCategory: Category = (CATEGORIES as readonly string[]).includes(cat)
    ? (cat as Category)
    : 'correctness'; // unknown categories are kept as correctness; scoring ignores category
  if (typeof title !== 'string' || title.trim() === '') return 'missing title';
  if (typeof body !== 'string' || body.trim() === '') return 'missing body';
  return {
    path: path.trim().replace(/^\.?\//, ''),
    line: lineNumber,
    severity: sev as Severity,
    category: finalCategory,
    title: title.trim(),
    body: body.trim(),
  };
}

/** Turns a model reply into candidate findings plus a list of what was unusable. */
export function parseModelOutput(text: string): ParseResult {
  const json = extractJson(text);
  const dropped: DroppedFinding[] = [];
  let items: unknown[];
  if (Array.isArray(json)) items = json;
  else if (isObject(json) && Array.isArray(json.findings)) items = json.findings;
  else {
    if (text.trim() !== '') {
      dropped.push({
        reason: 'invalid',
        detail: 'reply is not the expected JSON',
        raw: text.slice(0, 500),
      });
    }
    return { candidates: [], dropped };
  }

  const candidates: Finding[] = [];
  for (const item of items) {
    const result = validateFinding(item);
    if (typeof result === 'string') dropped.push({ reason: 'invalid', detail: result, raw: item });
    else candidates.push(result);
  }
  return { candidates, dropped };
}
