#!/usr/bin/env bash
# Prints the agents whose VERSION changed between two commits, as a GitHub
# Actions output: agents=["hello"]. Run from the repository root.
#   infra/changed-agents.sh <before-sha> <after-sha>
set -euo pipefail

before=${1:-}
after=${2:?usage: changed-agents.sh <before-sha> <after-sha>}

# A first push has no earlier commit (all zeros), and a force push may leave
# one that no longer exists. Then every agent counts as changed.
if git cat-file -e "$before^{commit}" 2>/dev/null; then
  files=$(git diff --name-only --diff-filter=d "$before" "$after" -- 'agents/*/VERSION')
else
  files=$(git ls-tree -r --name-only "$after" -- agents | grep '/VERSION$' || true)
fi

agents=$(printf '%s\n' "$files" |
  sed -n 's|^agents/\([^/]*\)/VERSION$|\1|p' |
  jq -R . | jq -sc .)
echo "agents=$agents"
