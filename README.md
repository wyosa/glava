```text
          __
   ____ _/ /___ __   ______ _
  / __ `/ / __ `/ | / / __ `/
 / /_/ / / /_/ /| |/ / /_/ /
 \__, /_/\__,_/ |___/\__,_/
/____/
```

Домашняя библиотека для себя и друзей: читать, слушать и трекать книги.

### Что нужно

- [Bun](https://bun.sh) 1.4.2, [Task](https://taskfile.dev/docs/installation), `ffmpeg`
- Docker — для `task ci` и сервера
- [Rust](https://rustup.rs) — для поиска глав в аудио

### Разработка

```sh
task setup       # зависимости и хуки Git
task dev         # http://localhost:3100, ссылка для админа — в консоли

# Поиск глав: нужен OPENROUTER_API_KEY в deploy/dev/.env
task setup:asr   # один раз
task worker      # рядом с task dev
```

### Сервер

```sh
# Нужен Caddy в Docker-сети proxy, сайт для него — в deploy/prod/Caddyfile
cp deploy/prod/.env.example deploy/prod/.env   # заполните
task prod:up                                   # запуск и обновление после git pull
task prod:logs -- web                          # здесь ссылка для админа
```

### Команды

| Команда | Что делает |
| --- | --- |
| `task` | Показать все команды |
| `task stop` | Остановить `dev` и `worker` |
| `task check` · `task ci` | Проверить код · всё, что проверяет GitHub, кроме образа |
| `task db:generate -- имя` | Создать миграцию |
| `task prod:backup` | Сохранить базу и книги в `deploy/prod/backups` |
| `task prod:restore -- backups/имя.tar` | Восстановить копию вместо текущих данных |

### Где что лежит

```text
apps/web/    Nuxt и Hono, SQLite, фоновые задачи
apps/asr/    Распознавание речи на Rust, GPL-3.0
deploy/      Образ, настройки разработки и сервера
tools/ci/    Скрипты проверок
```
