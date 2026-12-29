// Draws one step of a Taskfile in the terminal, see step.sh.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { constants } from 'node:os'
import { join } from 'node:path'
import { answerLines } from './answer.mjs'
import {
   blue,
   bold,
   clean,
   cut,
   dim,
   gradientLine,
   green,
   heading,
   live,
   openRun,
   out,
   pad,
   progress,
   readJson,
   red,
   rows,
   saveRun,
   spinner,
   spread,
   time,
   wave,
   width,
   withoutMark,
   yellow,
} from './ui.mjs'

const TAIL_LINES = 5
const MAX_WARNINGS = 5

// How long the steps took the last time, for the progress of those that do not tell it

const timesDir = join(import.meta.dir, '../../.task')
const timesFile = join(timesDir, 'times.json')

function saveTime(key, ms) {
   try {
      mkdirSync(timesDir, { recursive: true })
      writeFileSync(timesFile, JSON.stringify({ ...readJson(timesFile, {}), [key]: ms }))
   } catch {
      // Only the estimate is lost.
   }
}

// Docker Compose: the objects of its plain progress, « Container glava-worker Healthy »

const VERBS = ['up', 'down', 'run', 'restart', 'rm', 'build', 'start', 'stop']
const CONTAINER_READY = {
   up: ['Started', 'Running'],
   wait: ['Healthy', 'Exited'],
   down: ['Removed'],
   rm: ['Removed'],
   start: ['Started'],
   stop: ['Stopped'],
   restart: ['Started'],
}
const FAILED = ['Error', 'Unhealthy']

function composeOf(command) {
   const at = command.indexOf('compose')
   if (at < 0 || !command[at - 1]?.endsWith('docker')) return undefined
   const args = command.slice(at + 1)
   const verb = args.find((arg) => VERBS.includes(arg))
   // The objects of run are only its own container, and what counts is what that prints.
   return {
      verb,
      tracked: verb !== undefined && verb !== 'run',
      ready: CONTAINER_READY[args.includes('--wait') ? 'wait' : verb] ?? [],
      project: projectOf(args),
   }
}

function projectOf(args) {
   if (args.includes('-p')) return args[args.indexOf('-p') + 1]
   const env = existsSync('.env') ? readFileSync('.env', 'utf8') : ''
   return env.match(/^COMPOSE_PROJECT_NAME=["']?([\w-]+)/m)?.[1] ?? 'glava'
}

function parseObject(line) {
   const match = line.match(/^\s*(Container|Network|Volume|Image)\s+(\S+)\s+([A-Z][a-z]+)\b/)
   return match ? { kind: match[1], id: match[2].replaceAll('"', ''), status: match[3] } : undefined
}

// The step

async function runStep(mode, title, command) {
   const answer = mode === 'answer'
   const keepLog = !answer && (mode === 'log' || process.env.TASK_UI === 'log')
   const run = openRun()
   saveRun({ ...run, steps: run.steps + 1 })

   const compose = composeOf(command)
   const timeKey = `${title} ${Bun.hash(command.join('\0')).toString(36)}`
   const expected = readJson(timesFile, {})[timeKey]
   const objects = new Map()
   const lines = []
   let tail = []

   const isReady = ({ kind, status }) => (kind === 'Container' ? compose.ready.includes(status) : !status.endsWith('ing'))
   const shortName = (id) => id.replace(new RegExp(`^${compose.project}[-_]`), '').replace(/-\d+$/, '')

   function accept(line) {
      lines.push(line)
      const text = clean(line)
      const object = compose && parseObject(text)
      if (object) {
         if (!compose.tracked) return
         const known = objects.get(object.id)
         const next = { ...object, since: known?.since ?? performance.now() }
         if (isReady(next)) next.took = known?.took ?? performance.now() - next.since
         objects.set(object.id, next)
      } else if (text.trim()) {
         tail = [...tail, text.trimEnd()].slice(-TAIL_LINES)
      }
      if (keepLog) area.above(`${line}\n`)
   }

   function bar(frame, elapsed) {
      const all = [...objects.values()]
      const ready = all.filter(isReady).length
      if (all.length > 0) return progress(frame, ready / all.length, `${ready}/${all.length}`)
      if (!(expected > 1000)) return progress(frame)
      const left = expected - elapsed
      return progress(frame, Math.min(0.97, 1 - left / expected), left > 0 ? `about ${Math.ceil(left / 1000)}s left` : '')
   }

   function objectLines(frame) {
      const all = [...objects.values()]
      const room = Math.max(3, rows() - 7)
      // When not all of them fit, those still on the way matter more.
      const shown =
         all.length <= room ? all : [...all.filter((item) => !isReady(item)), ...all.filter(isReady)].slice(0, room - 1)
      const nameWidth = Math.min(36, Math.max(...shown.map((item) => shortName(item.id).length)) + 2)
      const result = shown.map((item) => {
         const ready = isReady(item)
         const failed = FAILED.includes(item.status)
         const mark = failed ? red('✖') : ready ? green('✔') : spinner(frame)
         const status = failed ? red(item.status) : ready ? green(item.status) : item.status
         const kind = item.kind === 'Container' ? '' : dim(` ${item.kind.toLowerCase()}`)
         return spread(
            `${mark} ${pad(cut(shortName(item.id), nameWidth - 1), nameWidth)}${status}${kind}`,
            dim(time(item.took ?? performance.now() - item.since)),
         )
      })
      if (shown.length < all.length) result.push(`  ${dim(`  and ${all.length - shown.length} more`)}`)
      return result
   }

   function liveLines(frame, elapsed) {
      const head = spread(`${wave(frame)}  ${bold(cut(title, width() - 20))}`, blue(time(elapsed)))
      if (rows() < 10) return [head]
      const log = keepLog
         ? []
         : tail.slice(objects.size > 0 ? -2 : -TAIL_LINES).map((line) => `  ${dim(`│ ${cut(line, width() - 2)}`)}`)
      return [...(run.steps > 0 ? [''] : []), head, bar(frame, elapsed), ...(objects.size > 0 ? objectLines(frame) : []), ...log]
   }

   const area = live(title, liveLines)

   // A hidden question would wait for ever, so a command that asks gets no terminal; a here-document passes.
   const child = spawn(command[0], command.slice(1), {
      stdio: [process.stdin.isTTY ? 'ignore' : 'inherit', 'pipe', 'pipe'],
      // An answer is shown as it came, so its colours are wanted; the output of a step is mostly read by this script.
      env: answer && !process.env.NO_COLOR ? { ...process.env, FORCE_COLOR: '1' } : process.env,
   })
   for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal))
   for (const stream of [child.stdout, child.stderr]) {
      let rest = ''
      stream.setEncoding('utf8')
      stream.on('data', (chunk) => {
         const parts = (rest + chunk).split('\n')
         rest = parts.pop()
         parts.forEach(accept)
      })
      stream.on('end', () => rest && accept(rest))
   }
   const code = await new Promise((resolve) => {
      child.on('error', (error) => {
         lines.push(error.code === 'ENOENT' ? `${command[0]}: command not found` : error.message)
         resolve(127)
      })
      child.on('close', (status, signal) => resolve(status ?? 128 + constants.signals[signal]))
   })
   const took = area.elapsed()

   if (code !== 0) {
      const rule = dim('─'.repeat(width()))
      const output = keepLog ? '' : `  ${rule}\n${(answer ? answerLines(lines) : lines).join('\n')}\n  ${rule}\n`
      const word = area.interrupted ? yellow('interrupted') : red(`exit ${code}`)
      area.close(
         `${spread(`${area.interrupted ? yellow('■') : red('✖')} ${bold(title)}  ${word}`, blue(time(took)))}\n  ${dim(`$ ${command.join(' ')}`)}\n${area.interrupted ? '' : output}`,
      )
      return code
   }

   saveTime(timeKey, took)
   if (answer) {
      area.close(`${spread(`${green('✔')} ${bold(title)}`, blue(time(took)))}\n\n${answerLines(lines).join('\n')}\n\n`)
      return 0
   }
   const titleWidth = Math.max(Math.min(26, Math.floor(width() / 2.4)), title.length + 2)
   const note = cut(noteOf(objects, lines), width() - titleWidth - 12)
   area.close(
      `${spread(`${green('✔')} ${pad(title, titleWidth)}${dim(note)}`, blue(time(took)))}\n${warningsOf(keepLog ? [] : lines)}`,
   )
   return 0
}

// What a service in the background or a build of an image says is a log, not words of the step itself.
const isLog = (line) => /^(\w+ +\| |#\d+ )/.test(line)

// What a passed step leaves next to its name: how many objects it touched, or the last thing it said.
function noteOf(objects, lines) {
   for (const kind of ['Container', 'Image']) {
      const count = [...objects.values()].filter((item) => item.kind === kind).length
      if (count > 0) return `${count} ${kind.toLowerCase()}${count === 1 ? '' : 's'}`
   }
   const texts = lines.map((line) => clean(line).trim())
   const last =
      texts.findLast((line) => /[\p{L}\p{N}]/u.test(line) && !line.startsWith('$ ') && !isLog(line) && !parseObject(line)) ?? ''
   return withoutMark(last)
}

// A passed step must not hide what it warned about.
function warningsOf(lines) {
   const found = lines
      .map((line) => clean(line).trim())
      .filter(
         (line) =>
            /\bwarn(ing)?s?\b/i.test(line) && !/\b(0|no) warnings?\b/i.test(line) && !isLog(line) && !line.startsWith('$ '),
      )
   const shown = found.slice(0, MAX_WARNINGS).map((line) => `    ${yellow(cut(line, width() - 2))}\n`)
   if (found.length > MAX_WARNINGS) shown.push(`    ${dim(`and ${found.length - MAX_WARNINGS} more, TASK_UI=log shows them`)}\n`)
   return shown.join('')
}

function finish(text) {
   const run = openRun()
   const steps = run.steps === 0 ? '' : dim(`${run.steps} step${run.steps === 1 ? '' : 's'}  `)
   out.write(
      `\n  ${gradientLine('━'.repeat(width()))}\n${spread(bold(text), `${steps}${blue(time(Date.now() - run.began))}`)}\n\n`,
   )
}

function skip(title, reason) {
   const run = openRun()
   saveRun({ ...run, steps: run.steps + 1 })
   out.write(`${spread(`${dim('○')} ${pad(title, 26)}${dim(reason)}`, dim('skipped'))}\n`)
}

const [mode, title, ...command] = process.argv.slice(2)
if (mode === 'done') finish(title)
else if (mode === 'skip') skip(title, command.join(' '))
else if (mode === 'open') heading(title)
else process.exitCode = await runStep(mode, title, command)
