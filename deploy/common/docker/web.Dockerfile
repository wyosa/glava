# syntax=docker/dockerfile:1.7
# Build context: repository root. One image runs both the site and the background jobs.
FROM rust:1.100.1-slim-trixie AS asr

RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /asr
COPY apps/asr/fetch.sh ./
RUN sh fetch.sh /models
COPY apps/asr/ ./
# On Intel and AMD the recognizer has no hand-written fast path, so the compiler gets AVX2: servers have had it since 2015.
RUN if [ "$(uname -m)" = x86_64 ]; then export RUSTFLAGS="-C target-cpu=x86-64-v3"; fi; cargo build --release --locked

FROM oven/bun:1.4.2-slim AS build

WORKDIR /app
COPY apps/web/package.json apps/web/bun.lock apps/web/bunfig.toml ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile --ignore-scripts

COPY apps/web/ ./
RUN bun run build

FROM oven/bun:1.4.2-slim

RUN apt-get update && apt-get upgrade -y && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=asr /models ./models
COPY --from=asr /asr/target/release/asr ./asr
COPY --from=build /app/.output ./.output
COPY --from=build /app/server/migrations ./server/migrations

# A new named volume inherits this owner.
RUN install -d -o bun -g bun /data
USER bun

ENV NODE_ENV=production DATA_DIR=/data PORT=3000 ASR_COMMAND=/app/asr ASR_MODELS=/app/models
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=1s \
    CMD bun -e "process.exit((await fetch('http://127.0.0.1:3000/api/health')).ok ? 0 : 1)"
CMD ["bun", ".output/server/index.mjs"]
