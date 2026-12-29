```text
          __
   ____ _/ /___ __   ______ _
  / __ `/ / __ `/ | / / __ `/
 / /_/ / / /_/ /| |/ / /_/ /
 \__, /_/\__,_/ |___/\__,_/
/____/
```

A self-hosted home library for you and your friends – read, listen to and track books.

### Features

- 📖 **Reader** – EPUB with a choice of fonts, themes and margins, footnotes, search in the text, several editions of one book
- 🎧 **Player** – chapters, speed, sleep timer and a history of the places where you stopped
- 🔄 **Spotify-like sync between devices** – start on the phone and go on at the computer, or control one from the other
- 🔗 **One place in the book** – stop listening and go on reading from there, and back. Works once AI has found the chapters
- ✨ **Book details with AI** – description, genres, series, year and age rating are filled in from a file or just a title and an author
- 🔖 **Audiobook chapters with AI** – it listens to the recording, compares it with the EPUB and marks the chapters. You check and publish
- 📚 **Your shelves** – want to read, reading, finished, with ratings and progress
- 👤 **Public profile** – a page with your books, a short link, an avatar and a banner, moving ones too
- 🔐 **Open or closed registration** – by invite, with approval or for everyone. Sign in with Google, Telegram or GitHub, no passwords
- 📱 **On your phone** – installs as an app and keeps books for reading and listening offline
- 🌍 **Two languages** – English and Russian, in a light and a dark theme

The AI features need an [OpenRouter](https://openrouter.ai/keys) key, everything else works without it.

📸 **[See how it looks →](SHOWCASE.md)**

### What you need

- [Bun](https://bun.sh) 1.5.0, [Task](https://taskfile.dev/docs/installation), `ffmpeg`
- Docker, for the Git hooks, `task ci` and the server
- [Rust](https://rustup.rs), for finding chapters in audio

### Development

```sh
task dev:setup      # dependencies and Git hooks, once
task dev:up         # http://localhost:3100, prints the link for the admin

# Finding chapters: needs OPENROUTER_API_KEY in deploy/dev/.env
task app:asr:build  # once
task dev:restart
```

The app and its worker run in the background, `task dev:logs` shows what they say and `task dev:down` stops them.

### Server

```sh
# Needs Caddy in the Docker network proxy, its site is in deploy/prod/Caddyfile
cp deploy/prod/.env.example deploy/prod/.env   # fill it in
task prod:up                                   # start, and update after git pull
task prod:logs -- web                          # the link for the admin is here
```

The recordings, the texts and the pictures live in [Garage](https://garagehq.deuxfleurs.fr), an S3 storage that starts beside the site. The database stays on the disk, and a backup takes both.

Updating a server that kept its files on the disk takes two steps. Save a backup, then add `S3_ACCESS_KEY` and `S3_SECRET_KEY` from `deploy/prod/.env.example` to your `.env`. The files move to Garage by themselves after the start, and the site works meanwhile.

Without the `S3_` settings the app keeps its files in a folder, as it does in development.

### Commands

| Command | What it does |
| --- | --- |
| `task` | List all commands |
| `task dev:up` · `dev:down` · `dev:restart` | Start, stop and restart the app and its worker |
| `task dev:ps` · `dev:logs` · `dev:info` | What runs · the logs · the address and the link for the admin |
| `task prod:up` · `prod:down` · `prod:restart` | The same for the site on the server |
| `task prod:ps` · `prod:logs` | What runs there · the logs |
| `task prod:backup` | Save the database and the files to `deploy/prod/backups` |
| `task prod:restore -- backups/name.tar` | Restore a backup in place of the current data |
| `task app:web:check` · `task ci` | Check the code · everything GitHub checks, except the image |
| `task db:generate -- name` | Create a migration |

In a terminal every command shows its steps, their progress and time. `TASK_UI=log` keeps the whole output of the steps, `TASK_UI=plain` turns the drawing off. Without Bun on the server the commands work the same, just without the drawing.

### What is where

```text
apps/web/    Nuxt and Hono, SQLite, files on the disk or in S3, background jobs
apps/asr/    Speech recognition in Rust, GPL-3.0
deploy/      The image, settings for development and the server
tools/ci/    Scripts of the checks
tools/dev/   Start and stop of the app in development
tools/task/  How the commands look in the terminal
```
