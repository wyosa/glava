// Follows logs, see step.sh: a colour for every service, the time of this computer where the line has one, and a colour
// for warnings and errors. TASK_UI=plain shows every line as it came.
import { spawn } from 'node:child_process'
import { constants } from 'node:os'
import { bold, clean, dim, heading, out, pad, red, rgb, spread, yellow } from './ui.mjs'

const PALETTE = [
   [125, 207, 255],
   [158, 206, 106],
   [224, 175, 104],
   [187, 154, 247],
   [115, 218, 202],
   [247, 140, 160],
   [122, 162, 247],
   [255, 158, 100],
]
// docker compose logs --timestamps puts the time of the server, in UTC, before every line.
const TIMED = /^(\d{4}-\d\d-\d\dT[\d:.]+Z) ?(.*)$/
const LEVEL = /^(\s*(?:\[\w+\] )*)(ERROR|FATAL|WARN|\[error\]|\[fatal\]|\[warn\]|error:|warn:)/i

const services = new Map()
let nameWidth = 6

function nameOf(container) {
   const name = container.replace(/-\d+$/, '')
   if (!services.has(name)) services.set(name, PALETTE[services.size % PALETTE.length])
   nameWidth = Math.max(nameWidth, name.length)
   return rgb(pad(name, nameWidth), services.get(name))
}

function format(message) {
   const [, at, timed] = message.match(TIMED) ?? []
   const text = clean(timed ?? message)
   if (text.trim() === '') return ''
   const shown = text.replace(LEVEL, (_, before, level) => `${before}${/warn/i.test(level) ? yellow(level) : red(level)}`)
   return at === undefined ? shown : `${dim(new Date(at).toTimeString().slice(0, 8))} ${shown}`
}

// A long message goes on under itself, not under the name of its service.
function show(container, message) {
   const name = nameOf(container)
   const lines = Bun.wrapAnsi(message, Math.max(20, (out.columns || 80) - nameWidth - 5), { hard: true, trim: false }).split('\n')
   lines.forEach((line, i) => out.write(`  ${i === 0 ? name : pad('', nameWidth)} ${dim('│')} ${line}\n`))
}

function print(line) {
   const [, container, message] = line.match(/^(\S+)\s+\| ?(.*)$/) ?? []
   const [, stoppedOne, code] = clean(line).match(/^(\S+) exited with code (\d+)/) ?? []
   if (container !== undefined) {
      const shown = format(message)
      if (shown !== '') show(container, shown)
   } else if (stoppedOne !== undefined) show(stoppedOne, (code === '0' ? dim : red)(`exited with code ${code}`))
   else out.write(`  ${line}\n`)
}

const [title, ...command] = process.argv.slice(2)
heading(title, command.includes('--follow') ? 'Ctrl+C stops it' : '')

let stopped = false
process.on('SIGINT', () => {
   stopped = true
})
const child = spawn(command[0], command.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] })
for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal))
for (const stream of [child.stdout, child.stderr]) {
   let rest = ''
   stream.setEncoding('utf8')
   stream.on('data', (chunk) => {
      const parts = (rest + chunk).split('\n')
      rest = parts.pop()
      parts.forEach(print)
   })
   stream.on('end', () => rest && print(rest))
}
const code = await new Promise((resolve) => {
   child.on('error', (error) => {
      out.write(`  ${red(error.message)}\n`)
      resolve(127)
   })
   child.on('close', (status, signal) => resolve(status ?? 128 + constants.signals[signal]))
})
if (stopped) out.write(`\n${spread(`${yellow('■')} ${bold(title)}`, dim('stopped'))}\n`)
// Ctrl+C is how reading of logs ends.
process.exitCode = stopped ? 0 : code
