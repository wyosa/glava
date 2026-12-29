// Colours what a command printed as its answer: JSON by its syntax or as a table, other text by its headings, addresses
// and commands.
import { blue, bold, cyan, dim, green, pad, yellow } from './ui.mjs'

const JSON_TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g

const colorJson = (line) =>
   line.replace(JSON_TOKEN, (token, string, colon, word, number) => {
      if (colon) return `${blue(string)}${dim(colon)}`
      if (string) return green(string)
      return word ? yellow(word) : cyan(number)
   })

// A list of small records of one shape reads better as a table.
function tableOf(value) {
   if (!Array.isArray(value) || value.length < 2) return undefined
   const keys = Object.keys(value[0] ?? {})
   const flat = (item) =>
      item !== null &&
      typeof item === 'object' &&
      Object.keys(item).join() === keys.join() &&
      Object.values(item).every((field) => field === null || typeof field !== 'object')
   if (keys.length === 0 || keys.length > 4 || !value.every(flat)) return undefined
   const sizes = keys.map(
      (key) => Math.max(...[key, ...value.map((item) => item[key])].map((field) => Bun.stringWidth(String(field)))) + 3,
   )
   const row = (fields, paint) => fields.map((field, i) => paint(pad(String(field), sizes[i]), field)).join('')
   return [
      row(keys, dim),
      ...value.map((item) => row(Object.values(item), (text, field) => (typeof field === 'number' ? cyan(text) : text))),
   ]
}

const colorText = (line) => {
   if (/^\S.*:$/.test(line)) return bold(line)
   return line.replace(/(https?:\/\/[^\s,)]+)|\b(task [a-z][\w:-]*(?: -- [A-Z]+ \S+)?)/g, (_, url, task) =>
      url ? cyan(url) : yellow(task),
   )
}

export function answerLines(lines) {
   const text = lines
      .join('\n')
      .replace(/^(\s*\n)+/, '')
      .trimEnd()
   if (text === '') return [`  ${dim('nothing to show')}`]
   let shown
   try {
      const value = JSON.parse(text)
      if (value === null || typeof value !== 'object') throw new Error('not a document')
      shown = tableOf(value) ?? JSON.stringify(value, null, 2).split('\n').map(colorJson)
   } catch {
      // The command may have coloured its text itself.
      shown = text.includes('\u001B[') ? text.split('\n') : text.split('\n').map(colorText)
   }
   return shown.map((line) => (line === '' ? '' : `  ${line}`))
}
