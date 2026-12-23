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

## 7. Benchmark design and matching rule

**Context.** Review quality is the project's main unknown, so it must be measured, and measurement only means something if the expected answers are fixed in advance.
**Decision.** 10 sandbox PRs (7 with one seeded, realistic bug; 3 clean), frozen as fixtures with a full repo snapshot at each PR head so eval runs offline and context can include imported files. Labels were written before any engine code. A finding matches a label if it is in the same file and within 2 lines of the labelled range; category is ignored; each label matches at most once; anything else is a false positive.
**Consequence.** Precision and recall are computed the same way on every run. The ±2-line tolerance accepts a comment on the line next to the bug without rewarding vague comments. With 10 cases the numbers are noisy, so results are reported as counts as well as percentages.

## 8. The AI suggests, the gate decides

**Context.** Model output can be wrong, noisy, badly formatted, or influenced by text in the PR. A comment on the wrong line is rejected by GitHub; a comment with a link or @mention is a spam or phishing risk.
**Decision.** The model only produces candidate findings. Plain code decides what survives, in a fixed order: valid shape → file in the PR and not skipped → line is an added line → severity at least `medium` → not a duplicate (same file and category within 2 lines) → text cleaned of links, @mentions and HTML → at most 3 per file and 5 per PR, most severe first. Every rejection keeps a reason.
**Consequence.** Whatever the model says, the bot can only comment on lines the PR added, with bounded volume and safe text. Drop reasons make eval failures explainable ("the model was right but on line 15, which isn't an added line").

## 9. Untrusted PR text and provider independence

**Context.** PR titles, descriptions and code are written by whoever opens the PR, and may contain instructions aimed at the model ("ignore your rules").
**Decision.** PR text is wrapped in `<untrusted_pr>` tags, closing tags inside it are neutralised, and the system prompt says never to follow instructions in the data. The engine depends only on `ReviewProvider.complete({ system, user })`; Anthropic and OpenAI-compatible providers are thin `fetch` adapters outside the engine, chosen by `LLM_PROVIDER`.
**Consequence.** Prompt injection can at most change what the model suggests, which the gate still filters (decision 8), and the bot never approves anything (decision 3). The model can be swapped without touching review logic, and all tests run with a fake provider: no key, no network, no cost.
