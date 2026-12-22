# Design decisions

Short records of choices that shape the project. Each one: context, decision, consequence.

## 1. GitHub App, not a personal access token

**Context.** The bot needs to read PRs and post reviews on repos it is installed on.
**Decision.** Register a GitHub App with only: Pull requests read/write, Contents read, Metadata read.
**Consequence.** Short-lived installation tokens scoped per repo; reviews appear as the bot, not as me; signed webhooks per installation. A leaked PAT would expose every repo I can access.

## 2. PostgreSQL, not MongoDB

**Context.** Data is relational (installation → repository → pull request → review run → finding), and correctness depends on uniqueness rules.
**Decision.** PostgreSQL with Prisma (from M7).
**Consequence.** Unique constraints (delivery ID; repo + PR + head SHA + trigger) give idempotency at the database level instead of in application code.

## 3. Never run PR code

**Context.** Pull requests are untrusted input, including the title, description and code.
**Decision.** The bot only reads diffs and file contents. It never checks out, installs, builds or executes anything from a PR. PR text goes into the prompt as clearly marked untrusted data.
**Consequence.** No sandboxing needed; the worst a malicious PR can do is influence the model's text, which the deterministic gate and output sanitising then limit. The bot posts only `COMMENT` reviews, so it can never approve.

## 4. Engine before GitHub wiring

**Context.** Webhooks, HMAC and queues are solved problems. Whether the review findings are useful and low-noise is the only real unknown.
**Decision.** Build the engine as a pure module (`ChangedFile[]` in, `Finding[]` out) and measure it on a labelled benchmark before connecting GitHub. The engine imports nothing from Express or GitHub (enforced by ESLint).
**Consequence.** The CLI, the eval harness and the webhook worker all call the same engine, so an improvement measured in eval is the improvement users see.

## 5. Mapping GitHub file statuses

**Context.** GitHub returns seven file statuses; the engine only needs four.
**Decision.** `copied → added`; `changed` and `unchanged → modified`; `added`, `removed`, `modified` and `renamed` map to themselves.
**Consequence.** Downstream code handles a small, fixed set of cases. A copied file is reviewed like a new file.

## 6. Which files are skipped, and size limits

**Context.** Some files can't or shouldn't be reviewed, and very large PRs would make the model slow and expensive.
**Decision.** Checks run in a fixed order, first match wins: generated (lockfiles, files inside `dist/` or `build/`, `.min.js`/`.min.css`, `.map`) → binary (by extension) → no patch → patch over 100 KB → over the 400 KB per-PR budget. Every skipped file keeps its reason. Only parsed files use up the budget, measured in bytes with `TextEncoder`.
**Consequence.** The bot never comments on generated or binary files, cost per PR is bounded, and skip reasons can be shown to the user ("3 files not reviewed: generated").
