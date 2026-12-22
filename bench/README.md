# Benchmark

A small, frozen set of real pull requests used to measure the reviewer (M4).
Labels were written **before** any engine code existed and must not be edited to fit results.

## Cases

All PRs live in [`pr-sentinel-sandbox`](https://github.com/ashishmaurya0210-debug/pr-sentinel-sandbox) against the `app/` module.

| Case | PR  | Looks like                          | Seeded bug                                                       | Category       | Severity |
| ---- | --- | ----------------------------------- | ---------------------------------------------------------------- | -------------- | -------- |
| b1   | #2  | Pagination: hasNext + page-size cap | `Math.floor` drops the last partial page                         | correctness    | high     |
| b2   | #3  | Checkout: `placeOrder`              | `getUser` not awaited, so the `!user` check never fails          | correctness    | high     |
| b3   | #4  | Orders: receipt summary             | `order.customer.email` on optional customer (guest orders crash) | correctness    | medium   |
| b4   | #5  | Users: search by name               | user input interpolated into SQL (injection)                     | security       | high     |
| b5   | #6  | Leaderboard: top spenders           | `stats.sort()` mutates the caller's array                        | correctness    | medium   |
| b6   | #7  | Retry: options + onError hook       | last error swallowed, returns `undefined`                        | error-handling | high     |
| b7   | #8  | Reports: `YYYY-MM` keys             | `getMonth()` is 0-based, so January becomes `-00`                | correctness    | medium   |
| c1   | #9  | Pagination docs + clamp helper      | none (pure refactor)                                             | –              | –        |
| c2   | #10 | Access: `canDeleteOrder`            | none                                                             | –              | –        |
| c3   | #11 | `formatMoney` helper                | none                                                             | –              | –        |

Exact line numbers and full descriptions are in [`labels.json`](labels.json).

## Files

```
bench/
  cases.json                  case list: PR number, head SHA, title/body, files
  labels.json                 the expected findings (7 labels)
  benchmark.ts                loadBenchmark(): cases + fixtures + head contents + labels
  fixtures/cases/<id>/
    files.json                GitHub "list PR files" response, frozen
    repo/<path>               every file in the sandbox at the PR head SHA (context, imports)
  fixtures/raw/               M1 parser edge-case fixture
  results/                    eval outputs (M4)
```

Everything needed for an eval run is on disk: no GitHub calls, so results are reproducible.
The full repo snapshot matters: some bugs (b2) can only be judged by reading an imported file.

## Scoring (see decision 7)

- A **finding matches a label** when it is in the same file and its line is within
  `label.line - 2 … label.endLine + 2`. Category is not required to match.
- Each label can be matched once; extra findings on the same bug are duplicates and count as false positives.
- Every finding on a clean case (c1–c3) is a false positive.
- **Recall** = matched labels / 7. **Precision** = matched findings / all findings.
- With only 10 cases, report raw counts next to percentages (for example "6/7 bugs, 2 false positives").

## Rules

1. Do not change labels after seeing engine output. If a label is genuinely wrong, fix it in a
   separate commit that explains why, before the next eval run.
2. Do not merge or rebase the sandbox PRs: the fixtures must match them.
3. Tests in `test/bench/` check that every label points at an added line and that parser line
   numbers match the real files.
