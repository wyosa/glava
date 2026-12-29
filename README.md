```text
          __
   ____ _/ /___ __   ______ _
  / __ `/ / __ `/ | / / __ `/
 / /_/ / / /_/ /| |/ / /_/ /
 \__, /_/\__,_/ |___/\__,_/
/____/
```

A home library for you and your friends: read, listen to and track books. In English and Russian.

### What you need

- [Bun](https://bun.sh) 1.4.2, [Task](https://taskfile.dev/docs/installation), `ffmpeg`
- Docker, for `task ci` and the server
- [Rust](https://rustup.rs), for finding chapters in audio

### Development

```sh
task setup       # dependencies and Git hooks
task dev         # http://localhost:3100, the link for the admin is in the console

# Finding chapters: needs OPENROUTER_API_KEY in deploy/dev/.env
task setup:asr   # once
task worker      # next to task dev
```

### Server

```sh
# Needs Caddy in the Docker network proxy, its site is in deploy/prod/Caddyfile
cp deploy/prod/.env.example deploy/prod/.env   # fill it in
task prod:up                                   # start, and update after git pull
task prod:logs -- web                          # the link for the admin is here
```

### Commands

| Command | What it does |
| --- | --- |
| `task` | List all commands |
| `task stop` | Stop `dev` and `worker` |
| `task check` · `task ci` | Check the code · everything GitHub checks, except the image |
| `task db:generate -- name` | Create a migration |
| `task prod:backup` | Save the database and the books to `deploy/prod/backups` |
| `task prod:restore -- backups/name.tar` | Restore a backup in place of the current data |

### What is where

```text
apps/web/    Nuxt and Hono, SQLite, background jobs
apps/asr/    Speech recognition in Rust, GPL-3.0
deploy/      The image, settings for development and the server
tools/ci/    Scripts of the checks
```
