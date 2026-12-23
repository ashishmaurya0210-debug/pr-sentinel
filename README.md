# PR Sentinel

An AI pull-request reviewer that posts a small number of checked, correctly placed inline comments. The review engine is built and measured on a labelled benchmark first, then connected to GitHub as an App.

> Status: **M3 — review engine (CLI).** See [`docs/decisions.md`](docs/decisions.md).

## Quick start

```bash
git clone <repo-url> && cd pr-sentinel
npm install
cp .env.example .env   # add LLM_API_KEY to run real reviews
npm test        # 143 tests, no API key needed
npm run dev     # http://localhost:3000/health
```

## Scripts

| Script                        | What it does                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                 | Start the server with reload                                                      |
| `npm test`                    | Run tests once (Vitest)                                                           |
| `npm run lint`                | ESLint                                                                            |
| `npm run typecheck`           | TypeScript, no output                                                             |
| `npm run build` / `start`     | Compile to `dist/` and run it                                                     |
| `npm run review -- --case b4` | Review one benchmark case (`--dry-run`: print prompt, `--fake`: no key, `--list`) |
| `npm run eval`                | Benchmark evaluation (arrives in M4)                                              |

## Layout

```
src/
  engine/     diff parser, context + prompt builder, output parser, gate — pure, no I/O
    review/   context.ts, prompt.ts, parse.ts, gate.ts, review.ts
  providers/  ReviewProvider: anthropic, openai-compatible, fake
  github/     app auth, PR fetch → ChangedFile adapter, review posting
  server/     Express app, webhook route
scripts/      review.ts (CLI)
bench/        fixtures, labels, results
docs/         decisions, eval log, case study
```

## Roadmap

- [x] M0 Foundations
- [x] M1 Diff parser
- [x] M2 Benchmark set (10 PRs, 7 labels: see bench/README.md)
- [x] M3 Review engine (CLI)
- [ ] M4 Evaluation harness
- [ ] M5 GitHub App + signed webhooks
- [ ] M6 End-to-end review on a live PR

**Next steps (out of scope for v1):** PostgreSQL state, BullMQ worker with retries, CI, deployment, repo config file.
