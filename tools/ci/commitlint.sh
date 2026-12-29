#!/usr/bin/env bash
# Checks the messages of the commits under test, or of the last one without a known base.
set -euo pipefail

cd "$(dirname "$0")/../.."
# shellcheck source=base.sh
source tools/ci/base.sh

if base="$(known_base)"; then
   bun run commitlint --from "$base" --to "${COMMIT_HEAD:-HEAD}" --verbose
else
   bun run commitlint --last --verbose
fi
