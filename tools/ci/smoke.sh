#!/usr/bin/env bash
# Starts a built image as the server does and waits until the site answers, then lets the recognizer hear a second of
# silence, for which it has to load its models: smoke.sh <image>.
set -euo pipefail

image="${1:?image}"
container="$(docker run --detach --cap-drop ALL --security-opt no-new-privileges:true \
   --env APP_URL=https://glava.example.com --env AUTH_SECRET=smoke-test-of-the-image-only "$image")"
trap 'docker rm --force --volumes "$container" >/dev/null' EXIT

for _ in {1..60}; do
   health="$(docker inspect --format '{{.State.Health.Status}}' "$container")"
   [[ "$health" == starting ]] || break
   sleep 1
done
if [[ "$health" != healthy ]]; then
   docker logs "$container" >&2
   echo "The site is $health." >&2
   exit 1
fi

head -c 64000 /dev/zero | docker run --rm --interactive "$image" /app/asr /app/models ru
echo 'The site answers and the recognizer hears.'
