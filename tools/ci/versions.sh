#!/usr/bin/env bash
# Fails when the files that repeat the version of Bun disagree. CI takes it from package.json, the image from its own
# tags, so a bump in one place would otherwise reach only a part of them.
set -euo pipefail

cd "$(dirname "$0")/../.."
status=0
version="$(sed -n 's/.*"packageManager": "bun@\([0-9.]*\)".*/\1/p' package.json)"

expect() { # FILE VALUE
   if [[ "$2" != "$version" ]]; then
      echo "bun: $1 names '${2:-nothing}', package.json has '$version'" >&2
      status=1
   fi
}

while read -r pinned; do
   expect deploy/common/docker/web.Dockerfile "$pinned"
done < <(sed -n 's/^FROM oven\/bun:\([0-9.]*\)-.*/\1/p' deploy/common/docker/web.Dockerfile)
expect README.md "$(sed -n 's/.*\[Bun\](https:\/\/bun\.sh) \([0-9.]*[0-9]\).*/\1/p' README.md)"

[[ "$status" != 0 ]] || echo "bun $version"
exit "$status"
