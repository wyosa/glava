#!/usr/bin/env bash
# Starts a built image beside the storage as the server does and waits until the site answers. A picture that lies on the
# disk from before has to move to the storage and still open. Then the recognizer hears a second of silence, for which it
# has to load its models: smoke.sh <image>.
set -euo pipefail

image="${1:?image}"
prod="$(cd "$(dirname "$0")/../../deploy/prod" && pwd)"
storage="$(sed -n 's/^ *image: \(dxflrs\/garage:.*\)$/\1/p' "$prod/compose.yaml")"
name="glava-smoke-$$"
key="GK$(openssl rand -hex 16)"
secret="$(openssl rand -hex 32)"
locked=(--cap-drop ALL --security-opt no-new-privileges:true --network "$name" --volume "$name:/data")

clean() {
   docker rm --force --volumes "$name" "$name-storage" >/dev/null 2>&1 || true
   docker volume rm "$name" >/dev/null 2>&1 || true
   docker network rm "$name" >/dev/null 2>&1 || true
}
trap clean EXIT

fail() {
   docker logs "$name-storage" >&2 || true
   docker logs "$name" >&2 || true
   echo "$1" >&2
   exit 1
}

# wait_for <how it is called> <command>
wait_for() {
   for _ in {1..60}; do
      if "${@:2}" >/dev/null 2>&1; then
         return
      fi
      sleep 1
   done
   fail "$1 does not answer."
}

docker network create "$name" >/dev/null
docker volume create "$name" >/dev/null
docker run --rm "${locked[@]}" "$image" sh -c 'mkdir -p /data/images && printf old > /data/images/old.jpg'

docker run --detach --name "$name-storage" "${locked[@]}" --network-alias garage --read-only --user 1000:1000 \
   --volume "$prod/garage.toml:/etc/garage.toml:ro" \
   --env GARAGE_RPC_SECRET="$secret" --env GARAGE_DEFAULT_BUCKET=glava \
   --env GARAGE_DEFAULT_ACCESS_KEY="$key" --env GARAGE_DEFAULT_SECRET_KEY="$secret" \
   "$storage" /garage server --single-node --default-bucket >/dev/null
wait_for 'The storage' docker exec "$name-storage" /garage bucket info glava

docker run --detach --name "$name" "${locked[@]}" \
   --env APP_URL=https://glava.example.com --env AUTH_SECRET=smoke-test-of-the-image-only \
   --env S3_ENDPOINT=http://garage:3900 --env S3_BUCKET=glava --env S3_ACCESS_KEY="$key" --env S3_SECRET_KEY="$secret" \
   "$image" >/dev/null
wait_for 'The site' docker exec "$name" bun -e "process.exit((await fetch('http://127.0.0.1:3000/api/health')).ok ? 0 : 1)"
wait_for 'The way to the storage' docker exec "$name" sh -c '! test -e /data/images/old.jpg'
picture="$(docker exec "$name" bun -e "console.log(await (await fetch('http://127.0.0.1:3000/api/images/old.jpg')).text())")"
[[ "$picture" == old ]] || fail 'A picture has not come back from the storage.'

head -c 64000 /dev/zero | docker run --rm --interactive "$image" /app/asr /app/models ru
echo 'The site answers, the files move to the storage and the recognizer hears.'
