/** One page of results plus paging info. */
export interface Page<T> {
  items: T[];
  /** 1-based page number actually returned. */
  page: number;
  totalPages: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, value), max);

/**
 * Returns the requested 1-based page. Out-of-range pages are clamped to the
 * first or last page, and an empty list still has one (empty) page.
 */
export function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = clamp(page, 1, totalPages);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, totalPages };
}
