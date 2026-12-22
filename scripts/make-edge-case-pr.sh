#!/usr/bin/env bash
# Creates ONE pull request in your pr-sentinel-sandbox repo that covers every M1 edge case,
# then saves GitHub's file list for it as a fixture.
#
# Usage (Git Bash / macOS / Linux), from anywhere:
#   bash scripts/make-edge-case-pr.sh <path-to-local-sandbox-clone> <path-to-pr-sentinel-repo>
#
# Needs: git, gh (logged in with `gh auth login`), a clone of pr-sentinel-sandbox with a main branch.
# Set NO_GITHUB=1 to only create the local commits (no push, no PR, no fixture).
set -euo pipefail

SANDBOX="${1:?path to your local pr-sentinel-sandbox clone}"
SENTINEL="${2:?path to your pr-sentinel repo}"
SENTINEL="$(cd "$SENTINEL" && pwd)"
BRANCH="m1-edge-cases"

cd "$SANDBOX"
git checkout -q main
git pull -q --ff-only 2>/dev/null || true

# ---------- base commit on main ----------
mkdir -p src
{
  echo "// cart.js: long enough that two edits far apart make two hunks"
  echo "export function total(items) {"
  echo "  let sum = 0;"
  echo "  for (let i = 0; i <= items.length; i++) {"
  echo "    sum += items[i].price;"
  echo "  }"
  echo "  return sum;"
  echo "}"
  for i in $(seq 1 20); do echo "export const filler$i = $i;"; done
  echo "export async function save(cart, db) {"
  echo "  db.write(cart);"
  echo "  return true;"
  echo "}"
} > src/cart.js

{ for i in $(seq 1 12); do echo "export const helper$i = () => $i;"; done; } > src/utils.js
{ echo "export const legacy = true;"; echo "export const version = 1;"; } > src/old-name.js
{ echo "export const doomed = 1;"; echo "export const alsoDoomed = 2;"; } > src/to-delete.js
printf 'export const a = 1;\nexport const b = 2;' > src/no-newline.js   # no trailing newline

git add -A
git commit -q -m "base files for M1 edge cases" || echo "(base already committed)"
[ "${NO_GITHUB:-0}" = "1" ] || git push -q origin main

# ---------- the PR branch ----------
git checkout -q -B "$BRANCH"

# 1) multi-hunk modify: fix the off-by-one at the top, add await at the bottom
sed -i.bak 's/i <= items.length/i < items.length/' src/cart.js
sed -i.bak 's/  db.write(cart);/  await db.write(cart);\n  console.log("saved");/' src/cart.js
rm -f src/*.bak

# 2) pure rename (no content change -> GitHub sends no patch)
git mv src/old-name.js src/new-name.js

# 3) rename WITH an edit (status renamed, patch present)
git mv src/utils.js src/helpers.js
sed -i.bak 's/helper6 = () => 6;/helper6 = () => 66;/' src/helpers.js && rm -f src/helpers.js.bak

# 4) new file
{ echo "export function greet(name) {"; echo "  return 'hi ' + name;"; echo "}"; } > src/new-file.js

# 5) deleted file
git rm -q src/to-delete.js

# 6) no-newline marker: change the last line, still no trailing newline
printf 'export const a = 1;\nexport const b = 3;' > src/no-newline.js

# 7) binary file (contains NUL bytes, so git and GitHub treat it as binary)
mkdir -p assets
printf '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01' > assets/logo.png

# 8) generated file
printf '{\n  "name": "sandbox",\n  "lockfileVersion": 3\n}\n' > package-lock.json

git add -A
git commit -q -m "M1 edge cases: multi-hunk, renames, new, deleted, no-newline, binary, lockfile"
echo "Local commit created on branch $BRANCH:"
git show --stat --oneline HEAD | sed 's/^/  /'

[ "${NO_GITHUB:-0}" = "1" ] && { echo "NO_GITHUB=1: stopping before push."; exit 0; }

git push -q -u origin "$BRANCH" --force
PR_URL="$(gh pr create --base main --head "$BRANCH" \
  --title "M1 edge cases fixture" \
  --body "Fixture PR for the PR Sentinel diff parser. Do not merge." 2>/dev/null \
  || gh pr view "$BRANCH" --json url --jq .url)"
PR_NUMBER="${PR_URL##*/}"
REPO="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"

mkdir -p "$SENTINEL/bench/fixtures/raw"
OUT="$SENTINEL/bench/fixtures/raw/sandbox-edge-cases.json"
gh api "repos/$REPO/pulls/$PR_NUMBER/files?per_page=100" > "$OUT"

echo "PR:      $PR_URL"
echo "Fixture: $OUT"
echo "Files:"
gh api "repos/$REPO/pulls/$PR_NUMBER/files?per_page=100" \
  --jq '.[] | "  \(.status)\t\(.filename)\t patch: \(if .patch then "yes" else "NO" end)"'
