#!/bin/sh
# Runs one command of a Taskfile and draws it in the terminal.
#
#   step.sh "Image" docker compose build                      a step: a loader, the state on top, the last lines
#   step.sh --log "Tests" bun test                            a step that keeps its output on the screen
#   step.sh --all "App" app:web:lint app:web:types            several tasks at once, a line for each
#   step.sh --answer "Addresses" bun tools/dev/info.mjs       a command whose output is what was asked for
#   step.sh --open "Migration" bun run db:generate            a command that takes the terminal over
#   step.sh --logs "Logs" docker compose logs --follow        logs of Compose or of tools/dev/stack.mjs by service
#   step.sh --ps "Site" docker compose ps                     what runs, of the same two, as a table
#   step.sh --list "Tasks" task --list                        the tasks of the Taskfile
#   step.sh --skip "Speech recognition" "not built here"      a step that is left out, and why
#   step.sh --done "The site is up"                           closes the run with its steps and time
#
# Without a terminal, in CI or without Bun the command runs as it is, so its output can be piped; a step only gets its
# name above. TASK_UI=log keeps the output of every step, TASK_UI=plain turns the drawing off.

mode=step
case "$1" in
   --*)
      mode=${1#--}
      shift
      ;;
esac
title=$1
shift

here=$(dirname "$0")
if [ -t 1 ] && [ -z "${CI:-}" ] && [ "${TASK_UI:-}" != plain ] && [ "${TERM:-dumb}" != dumb ] && command -v bun >/dev/null 2>&1; then
   # The steps of a run share the process of Task that started them.
   TASK_UI_RUN=$PPID
   export TASK_UI_RUN
   # The .env of the working directory is for Compose, Bun must not hand it to the command.
   case "$mode" in
      step | log | answer | skip | done) exec bun --no-env-file "$here/step.mjs" "$mode" "$title" "$@" ;;
      all | logs | ps | list) exec bun --no-env-file "$here/$mode.mjs" "$title" "$@" ;;
      open)
         bun --no-env-file "$here/step.mjs" open "$title"
         # The tasks this command runs get their names instead of a banner each.
         export TASK_UI_NESTED=1
         exec "$@"
         ;;
   esac
fi

case "$mode" in
   done)
      printf '✅ %s\n' "$title"
      exit 0
      ;;
   skip)
      printf '⏭️ %s: %s\n' "$title" "$*"
      exit 0
      ;;
   all) TASK_UI_PLAIN=1 exec bun --no-env-file "$here/all.mjs" "$title" "$@" ;;
   step | log) printf '▸ %s\n  $ %s\n' "$title" "$*" >&2 ;;
esac
exec "$@"
