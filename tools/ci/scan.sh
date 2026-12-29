#!/usr/bin/env bash
# Scans the repository: scan.sh secrets|deps|config|image <name>. The scanners run from images pinned by their digests.
set -euo pipefail

cd "$(dirname "$0")/../.."
# shellcheck source=base.sh
source tools/ci/base.sh

gitleaks=ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
osv=ghcr.io/google/osv-scanner:v2.8.1@sha256:d643fe87a1690564aad3675d994a2b602b03ac8284f54ee832b2222d0c0c2612
trivy=ghcr.io/aquasecurity/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36

mounts=(--volume "$PWD:/repo:ro" --workdir /repo)
# The volume keeps the database of vulnerabilities between runs.
cache=(--volume glava-trivy:/root/.cache/trivy)
strict=(--quiet --exit-code 1 --severity 'HIGH,CRITICAL')
case "${1:-}" in
   secrets)
      # The commits under test, all of them without a known base; before a commit, what is staged for it. In a worktree
      # .git only points at the real folder, so both are mounted where they are.
      history="$(git rev-parse --path-format=absolute --git-common-dir)"
      scan=(docker run --rm --env GIT_INDEX_FILE --volume "$PWD:$PWD:ro" --volume "$history:$history:ro" --workdir "$PWD"
         "$gitleaks" git --redact --no-banner)
      if [[ "${CI:-}" != true ]]; then
         "${scan[@]}" --pre-commit --staged .
      elif base="$(known_base)"; then
         "${scan[@]}" --log-opts "${base}..${COMMIT_HEAD:-HEAD}" .
      else
         "${scan[@]}" .
      fi
      ;;
   deps)
      # The database of OSV holds some advisories of Nuxt 3 with no end, so the packages of Bun are left to Bun.
      bun audit
      (cd apps/web && bun audit)
      docker run --rm "${mounts[@]}" "$osv" scan source --lockfile apps/asr/Cargo.lock
      ;;
   config)
      docker run --rm "${mounts[@]}" "${cache[@]}" "$trivy" config "${strict[@]}" deploy
      echo 'nothing high or critical'
      ;;
   image)
      # The image comes on stdin, so the scanner gets neither a registry nor the Docker socket.
      # shellcheck disable=SC2016
      docker save "${2:?image}" | docker run --rm --interactive "${cache[@]}" --entrypoint sh "$trivy" -c \
         'cat > /tmp/image.tar && trivy image --ignore-unfixed --scanners vuln,secret --input /tmp/image.tar "$@"' \
         sh "${strict[@]}"
      echo 'nothing high or critical'
      ;;
   *)
      echo "usage: $0 secrets|deps|config|image <name>" >&2
      exit 2
      ;;
esac
