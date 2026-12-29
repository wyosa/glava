#!/usr/bin/env bash
# Checks the workflows, their shell included, and fails when one takes a remote action by a tag or a branch: both can be
# moved to another commit, while the job hands its actions the token of the repository.
set -euo pipefail

cd "$(dirname "$0")/../.."

actionlint=rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667
run=(docker run --rm --volume "$PWD:/repo:ro" --workdir /repo)

"${run[@]}" "$actionlint" -color
"${run[@]}" --entrypoint shellcheck "$actionlint" --external-sources --source-path=SCRIPTDIR tools/ci/*.sh tools/task/step.sh apps/asr/fetch.sh

unpinned="$(grep -rnE '^[[:space:]-]*uses:[[:space:]]+[^.[:space:]]' .github \
   | grep -vE 'uses:[[:space:]]+[^[:space:]]+@[0-9a-f]{40}[[:space:]]+#[[:space:]]+v[0-9]' || true)"
if [[ -n "$unpinned" ]]; then
   echo "$unpinned" >&2
   echo 'Pin these actions to a full commit SHA followed by a version comment.' >&2
   exit 1
fi
