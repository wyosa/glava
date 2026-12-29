#!/bin/sh
# Takes the sources of tinyasr and the two models we use at one pinned commit: fetch.sh <models folder>.
# The crate on crates.io is older and needs the whole recording in memory; the full repository weighs hundreds of megabytes.
set -eu
REVISION=39021c5372df3d311c9968583c60331e03ab097b
MODELS=${1:?models folder}
cd "$(dirname "$0")"

if [ "$(git -C vendor/tinyasr rev-parse HEAD 2>/dev/null)" != "$REVISION" ]; then
   rm -rf vendor/tinyasr
   git clone --quiet --filter=blob:none --no-checkout https://github.com/dkaraush/tinyasr vendor/tinyasr
   git -C vendor/tinyasr sparse-checkout set --no-cone /src/ /include/ /Cargo.toml /README.md /LICENSE \
      /models/en-ru-uk.tzf.gz /models/silero_vad.onnx.gz
   git -C vendor/tinyasr checkout --quiet "$REVISION"
fi
mkdir -p "$MODELS"
for model in en-ru-uk.tzf silero_vad.onnx; do
   gunzip -c "vendor/tinyasr/models/$model.gz" >"$MODELS/$model"
done
