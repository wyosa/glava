// Prints what a developer needs once the app is up: its address, how to sign in, the link for the first admin while there
// is none, and what is not set up yet. task dev:up runs it after the start, task dev:info alone.
import { Database } from 'bun:sqlite'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { answers, dataDir, port, running, services } from './stack.mjs'

const root = join(import.meta.dir, '../..')

// tools/task/step.sh prints the answer in the terminal and asks for its colours.
const color = (process.stdout.isTTY || process.env.FORCE_COLOR) && !process.env.NO_COLOR
const paint = (code) => (text) => (color ? `\u001B[${code}m${text}\u001B[0m` : text)
const bold = paint('1')
const dim = paint('2')
const green = paint('32')
const yellow = paint('33')
const cyan = paint('36')

const appUrl = process.env.APP_URL || `http://localhost:${port}`

// The server makes this link at its start and keeps it until an admin has signed up; server/features/users decides both.
function adminLink() {
   const file = join(dataDir, 'glava.db')
   if (!existsSync(file)) return undefined
   const db = new Database(file, { readonly: true })
   try {
      if (db.query(`select 1 from users where role = 'admin' and banned = 0 and approved = 1`).get()) return undefined
      const invite = db
         .query(
            `select code from invites where role = 'admin' and created_by is null and used_at is null order by created_at desc`,
         )
         .get()
      return invite && `${appUrl}/invite/${invite.code}`
   } finally {
      db.close()
   }
}

const up = { app: running('app').length > 0 && (await answers()), worker: running('worker').length > 0 }
const rows = [
   ['App', up.app, cyan(appUrl), 'sign in with any name, only in development'],
   ['Worker', up.worker, 'finds chapters in audio', 'the log of both: task dev:logs'],
]
const count = Object.values(up).filter(Boolean).length
const lines = [
   `${bold('Dev stack')} ${dim(`${count} of ${Object.keys(services).length} running, data in ${relative(root, dataDir) || '.'}`)}`,
]
for (const [label, isUp, text, note] of rows) {
   lines.push(
      `  ${isUp ? green('●') : yellow('○')} ${label.padEnd(9)}${text}${isUp ? '' : ` ${yellow('not running')}`}`,
      `${' '.repeat(13)}${dim(note)}`,
   )
}

const link = adminLink()
if (link) lines.push('', `  ${green(bold('There is no admin yet.'))} Sign up as one:`, `  ${cyan(link)}`)

const missing = []
if (!process.env.OPENROUTER_API_KEY)
   missing.push(`${bold('OPENROUTER_API_KEY')} in deploy/dev/.env fills in the cards of books and finds chapters`)
if (!existsSync(process.env.ASR_COMMAND || join(root, 'apps/asr/target/release/asr')))
   missing.push(`${bold('task app:asr:build')} lets the worker hear the audio`)
if (missing.length > 0)
   lines.push('', `  ${yellow('Not set up, the rest works without it.')}`, ...missing.map((text) => `  ${text}`))

console.log(lines.join('\n'))
