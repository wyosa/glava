// The look the scripts of tools/task share: colours, text of a known width, the banner and the run.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

// The letters of README.md. The name of the command stands beside the line the letters stand on.
const LOGO = [
   '          __',
   '   ____ _/ /___ __   ______ _',
   '  / __ `/ / __ `/ | / / __ `/',
   ' / /_/ / / /_/ /| |/ / /_/ /',
   ' \\__, /_/\\__,_/ |___/\\__,_/',
   '/____/',
]
const LOGO_WIDTH = 29
const BASELINE = 4
// From the blue of the app to its orange.
const GRADIENT = [
   [82, 146, 236],
   [190, 110, 190],
   [244, 116, 66],
]

export const out = process.stdout
export const rows = () => out.rows || 24
export const width = () => Math.max(30, Math.min(out.columns || 80, 92) - 4)

// Colours

const color = !process.env.NO_COLOR
const truecolor = /truecolor|24bit/.test(process.env.COLORTERM ?? '')
const paint = (code) => (text) => (color ? `\u001B[${code}m${text}\u001B[39;22m` : `${text}`)
export const bold = paint('1')
export const dim = paint('2')
export const red = paint('31')
export const green = paint('32')
export const yellow = paint('33')
export const blue = paint('34')
export const cyan = paint('36')

export function rgb(text, value) {
   if (!color) return text
   const code = truecolor
      ? `38;2;${value.join(';')}`
      : `38;5;${value.reduce((sum, part) => sum * 6 + Math.round(part / 51), 0) + 16}`
   return `\u001B[${code}m${text}\u001B[39m`
}

// The colour of the gradient at 0…1.
export function gradient(text, at) {
   const place = Math.min(0.9999, Math.max(0, at)) * (GRADIENT.length - 1)
   const from = Math.floor(place)
   return rgb(
      text,
      GRADIENT[from].map((value, i) => Math.round(value + (GRADIENT[from + 1][i] - value) * (place - from))),
   )
}

export const gradientLine = (text, size = text.length, shift = 0) =>
   [...text].map((char, i) => (char === ' ' ? char : gradient(char, (i + shift) / size))).join('')

// Text

export const clean = (text) =>
   Bun.stripANSI(text.slice(text.lastIndexOf('\r') + 1))
      .replaceAll('\t', '  ')
      .replace(/\p{Cc}/gu, '')

// Tools like to begin a line with an emoji, a tick or a clock of their own.
export const withoutMark = (text) => text.replace(/^\d+:\d+[AP]M [A-Z]{3} /, '').replace(/^[^\p{L}\p{N}(«"']+/u, '')

export function cut(text, max) {
   if (Bun.stringWidth(text) <= max) return text
   let result = ''
   let used = 0
   for (const char of text) {
      used += Bun.stringWidth(char)
      if (used > max - 1) break
      result += char
   }
   return `${result}…`
}

export const pad = (text, size) => text + ' '.repeat(Math.max(0, size - Bun.stringWidth(text)))

export function time(ms) {
   const seconds = ms / 1000
   if (seconds < 60) return `${seconds.toFixed(1)}s`
   return `${Math.floor(seconds / 60)}m ${String(Math.floor(seconds % 60)).padStart(2, '0')}s`
}

// `left` and `right` at the edges of the line; both may be painted.
export const spread = (left, right) =>
   `  ${left}${' '.repeat(Math.max(1, width() - Bun.stringWidth(left) - Bun.stringWidth(right)))}${right}`

export function readJson(file, fallback) {
   try {
      return JSON.parse(readFileSync(file, 'utf8'))
   } catch {
      return fallback
   }
}

// The run: what the commands of one process of Task share. The first of them prints the banner.

const runFiles = 'glava-task-'
const taskPid = process.env.TASK_UI_RUN ?? String(process.ppid)
const runFile = join(tmpdir(), `${runFiles}${taskPid}.json`)
delete process.env.TASK_UI_RUN

export function openRun() {
   const ps = spawnSync('ps', ['-o', 'lstart=,args=', '-p', taskPid], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } })
   const [, started, args] = ps.stdout?.match(/^\s*(\w+ +\w+ +\d+ +[\d:]+ +\d+)\s+(.*)/) ?? [undefined, '', 'task']
   const saved = readJson(runFile)
   // The start tells the process from an older one of the same number.
   if (saved?.started === started) return saved

   for (const name of readdirSync(tmpdir()).filter((item) => item.startsWith(runFiles))) {
      const file = join(tmpdir(), name)
      try {
         if (Date.now() - statSync(file).mtimeMs > 86_400_000) unlinkSync(file)
      } catch {
         // Another run removed it first.
      }
   }
   banner(args)
   const run = { started, began: Date.parse(started) || Date.now(), steps: 0 }
   saveRun(run)
   return run
}

export const saveRun = (run) => writeFileSync(runFile, JSON.stringify(run))

function banner(args) {
   // What follows -- may be a token.
   const [command, ...rest] = args.split(' -- ')[0].split(' ')
   const name = [basename(command), ...rest].join(' ')
   if (process.env.TASK_UI_NESTED) {
      out.write(`\n  ${bold(name)}\n`)
      return
   }
   const room = width() - LOGO_WIDTH - 3
   if (room < 0 || rows() < 14) {
      out.write(`\n  ${bold(gradientLine('glava'))}  ${dim(cut(name, width() - 7))}\n\n`)
      return
   }
   // The gradient follows the slant of the letters.
   const logo = LOGO.map((line, i) => `  ${gradientLine(line, LOGO_WIDTH + LOGO.length, i)}`)
   const beside = Bun.stringWidth(name) <= room
   if (beside) logo[BASELINE] = `${pad(logo[BASELINE], LOGO_WIDTH + 5)}${dim(name)}`
   out.write(`${logo.join('\n')}\n${beside ? '' : `\n  ${dim(cut(name, width()))}\n`}\n`)
}

// The line above a command that prints or draws by itself.
export function heading(title, note = '') {
   openRun()
   out.write(`${spread(`${gradient('▶', 0.5)} ${bold(title)}`, dim(note))}\n\n`)
}

// A part of the screen that is redrawn in place while a command runs; everything else goes above it and stays.
const FRAME_MS = 80
const WAVE = '▁▂▃▄▅▆▇█'
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'

export const spinner = (frame) => yellow(SPINNER[frame % SPINNER.length])

export const wave = (frame) =>
   Array.from({ length: 8 }, (_, i) => {
      const height = (Math.sin(frame * 0.35 - i * 0.8) + Math.sin(frame * 0.19 + i * 1.3) + 2) / 4
      return gradient(WAVE[Math.round(height * (WAVE.length - 1))], i / 8)
   }).join('')

// `done` is a share of the whole; without it a comet runs along the bar.
export function progress(frame, done, label = '') {
   const size = width() - 18
   const cells = Array.from({ length: size }, (_, i) => {
      if (done !== undefined) return i < Math.round(done * size) ? gradient('━', i / size) : dim('─')
      const behind = ((frame % (size + 14)) - i + size + 14) % (size + 14)
      return behind < 14 ? gradient(behind < 9 ? '━' : '╌', i / size) : dim('─')
   })
   return `  ${cells.join('')}  ${dim(label)}`
}

export function live(title, linesOf) {
   const began = performance.now()
   let drawn = 0
   const area = { interrupted: false, elapsed: () => performance.now() - began, above, close }
   const erase = () => (drawn > 0 ? `\u001B[${drawn}A\r\u001B[J` : '\r')

   function draw() {
      if (area.interrupted) return
      const elapsed = area.elapsed()
      const next = linesOf(Math.floor(elapsed / FRAME_MS), elapsed)
      const home = drawn > 0 ? `\u001B[${drawn}A` : ''
      out.write(`\u001B[?2026h${home}${next.map((line) => `\r\u001B[2K${line}\n`).join('')}\u001B[J\u001B[?2026l`)
      drawn = next.length
   }

   function above(text) {
      const before = erase()
      drawn = 0
      out.write(before + text)
      draw()
   }

   function close(text) {
      clearInterval(timer)
      out.write(`${erase()}${text}\u001B[?25h`)
      drawn = 0
   }

   // The child gets Ctrl+C from the terminal itself; the step waits until it has stopped.
   process.on('SIGINT', () => {
      if (area.interrupted) return
      out.write(`${erase()}  ${yellow('■')} ${title} ${dim('is stopping')}\n`)
      drawn = 0
      area.interrupted = true
   })
   process.on('exit', () => out.write('\u001B[?25h'))

   out.write('\u001B[?25l')
   const timer = setInterval(draw, FRAME_MS)
   draw()
   return area
}
