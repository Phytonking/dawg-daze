#!/bin/sh
# One refinement edit -> one PR. Usage: tools/ship.sh "<short title>" "<what changed / how verified>"
# Branches from main, commits all tracked changes, opens a PR, runs the headless play check against the local dev
# server, and squash-merges only if the check passes (otherwise leaves the PR open and exits non-zero).
set -e
# hard timeouts: a hung gh/git call must not stall the loop (pr create once hung 22 min)
export GH_PROMPT_DISABLED=1 GH_NO_UPDATE_NOTIFIER=1
T="/usr/bin/timeout -k 5"
export GIT_TERMINAL_PROMPT=0
gh() { $T 90 /opt/homebrew/bin/gh "$@"; }
TITLE="$1"; BODY="$2"; [ -n "$TITLE" ] || { echo "usage: tools/ship.sh title body"; exit 2; }
BR="loop/$(date +%Y%m%d-%H%M%S)"
git checkout -q -b "$BR"
git add -A
git diff --cached --quiet && { echo "nothing to ship"; git checkout -q main; git branch -q -D "$BR"; exit 0; }
git commit -q -m "$TITLE

$BODY

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
$T 180 git push -q -u origin "$BR" >/dev/null 2>&1 || { echo "push failed/timed out"; git checkout -q main; exit 1; }
URL=$(gh pr create --base main --head "$BR" --title "$TITLE" --body "$BODY

Verification: \`node tools/check.mjs\` (headless play test) runs before merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)" 2>&1 | grep -v _ghr_ | tail -1)
echo "PR: $URL"
if $T 240 node tools/check.mjs 5173 | tail -1 | grep -q '"glError":0'; then
  gh pr merge "$URL" --squash --delete-branch 2>&1 | grep -v _ghr_ || true
  git checkout -q main; $T 60 git pull -q --ff-only 2>&1 | grep -v _ghr_ || true; git branch -q -D "$BR" 2>/dev/null || true
  echo "MERGED $URL"
else
  gh pr comment "$URL" --body "Headless play check failed; not merging." 2>&1 | grep -v _ghr_ || true
  git checkout -q main; echo "CHECK FAILED — PR left open: $URL"; exit 1
fi
