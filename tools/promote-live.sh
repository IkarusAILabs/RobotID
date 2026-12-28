#!/usr/bin/env bash
# Moves the `live` branch, which the web host builds from, to a commit that has passed CI and
# whose migrations are applied (ADR-017). Only ever moves it forward: never a force-push.
#
# Usage: tools/promote-live.sh <commit>      (run in a full clone with a remote called origin)
set -euo pipefail

commit=$(git rev-parse --verify --quiet "${1:-}^{commit}") || { echo "::error::Give a commit that exists."; exit 2; }
git fetch --quiet origin main

if ! git merge-base --is-ancestor "$commit" FETCH_HEAD; then
  echo "::error::$commit is not on main."
  exit 1
fi

if ! git ls-remote --exit-code --heads origin refs/heads/live > /dev/null; then
  git push --quiet origin "$commit:refs/heads/live"
  echo "Created live at $commit."
  exit 0
fi

git fetch --quiet origin live
live=$(git rev-parse FETCH_HEAD)
if git merge-base --is-ancestor "$commit" "$live"; then
  echo "live ($live) already contains $commit."
elif git merge-base --is-ancestor "$live" "$commit"; then
  git push --quiet origin "$commit:refs/heads/live"
  echo "Moved live from $live to $commit."
else
  echo "::error::live ($live) has commits that are not on main. Nothing was changed; see docs/release/runbook.md."
  exit 1
fi
