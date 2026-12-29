// Lists the tasks by their groups, what their names begin with, see step.sh.
import { spawnSync } from 'node:child_process'
import { bold, cut, dim, gradient, openRun, out, pad } from './ui.mjs'

const [, ...command] = process.argv.slice(2)
const result = spawnSync(command[0], [...command.slice(1), '--json'], { encoding: 'utf8' })
if (result.status !== 0) {
   process.stderr.write(result.stderr || `${result.error?.message}\n`)
   process.exit(result.status ?? 127)
}
const tasks = JSON.parse(result.stdout).tasks.filter((task) => task.name !== 'default')

// app:web and app:asr are two applications.
const groupOf = (name) =>
   name
      .split(':')
      .slice(0, name.startsWith('app:') ? 2 : 1)
      .join(':')
// The daily ones first.
const ORDER = ['dev', 'prod', 'app:web', 'app:asr', 'db', 'ci', 'security', 'repo']
const placeOf = (name) => (ORDER.includes(name) ? ORDER.indexOf(name) : ORDER.length)
const groups = Object.entries(Object.groupBy(tasks, (task) => groupOf(task.name))).sort(([a], [b]) => placeOf(a) - placeOf(b))

openRun()
const columns = Math.min(out.columns || 80, 140) - 4
const nameWidth = Math.min(Math.floor(columns / 2), Math.max(...tasks.map((task) => task.name.length)) + 3)

function wrap(text, size) {
   const lines = ['']
   for (const word of text.split(' ')) {
      const last = lines[lines.length - 1]
      if (last !== '' && Bun.stringWidth(`${last} ${word}`) > size) lines.push(word)
      else lines[lines.length - 1] = last === '' ? word : `${last} ${word}`
   }
   return lines
}

groups.forEach(([, items], i) => {
   for (const { name, desc } of items) {
      const full = cut(name, nameWidth - 1)
      const at = full.indexOf(':') + 1
      const shown = `${dim(full.slice(0, at))}${bold(gradient(full.slice(at), i / Math.max(1, groups.length - 1)))}`
      const [first, ...more] = wrap(desc, columns - nameWidth - 3)
      out.write(`  ${pad(shown, nameWidth)}${first}\n`)
      // The text of a description begins after its emoji.
      for (const line of more) out.write(`  ${' '.repeat(nameWidth + 3)}${line}\n`)
   }
   out.write('\n')
})
