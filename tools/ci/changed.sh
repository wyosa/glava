#!/usr/bin/env bash
# Checks only what the changes can break: changed.sh staged before a commit, changed.sh pushed before a push. GitHub
# runs every check anyway, so nobody has to wait for the linter to push a line of the README.
set -euo pipefail

cd "$(dirname "$0")/../.."

# The files of the commits that no remote has yet. Git names what it pushes on stdin, a line for each branch.
pushed() {
   local commit
   if [[ -t 0 ]]; then
      echo "HEAD $(git rev-parse HEAD)"
   else
      cat
   fi | while read -r _ commit _; do
      # A branch that is being deleted has zeros for its commit.
      if [[ ! "$commit" =~ ^0+$ ]]; then
         git log --format= --name-only --no-renames --diff-merges=first-parent "$commit" --not --remotes
      fi
   done
}

touches() {
   grep -qE "$1" <<<"$changed"
}

case "${1:-}" in
   staged)
      changed="$(git diff --cached --name-only --no-renames)"
      task security:secrets
      ;;
   pushed)
      changed="$(pushed)"
      task security:check
      ;;
   *)
      echo "usage: $0 staged|pushed" >&2
      exit 2
      ;;
esac

if touches '^(\.github|\.husky|deploy|tools)/|^[^/]*\.(json|lock|yaml)$'; then task repo:check; fi
if touches '^apps/asr/'; then
   if [[ -d apps/asr/vendor ]]; then
      task check:asr
   else
      echo '⏭️ apps/asr is not set up here, so only CI checks it'
   fi
fi
if touches '^apps/web/'; then
   echo '⏳ apps/web has changed: the linter says nothing for two or three minutes'
   task check
fi
