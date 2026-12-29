#!/usr/bin/env bash
# Checks before a commit what its staged changes can break: their secrets always, then the part they touch. The rest of
# task ci runs before a push.
set -euo pipefail

cd "$(dirname "$0")/../.."
staged="$(git diff --cached --name-only --no-renames)"

touches() {
   grep -qE "$1" <<<"$staged"
}

task security:secrets
if touches '^apps/web/'; then task check; fi
if touches '^apps/asr/'; then task check:asr; fi
if touches '^(\.github|\.husky|deploy|tools)/|^[^/]*\.(json|lock|yaml)$'; then task repo:check; fi
