// Runs several tasks at once as one step, see step.sh: a line for each while they run, and after them the output of those
// that have failed. One failure does not stop the others, so a single run shows everything there is to fix.
import { spawn } from 'node:child_process'
import {
   blue,
   bold,
   clean,
   cut,
   dim,
   green,
   live,
   openRun,
   out,
   pad,
   progress,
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

const plain = process.env.TASK_UI_PLAIN === '1'
const [title, ...names] = process.argv.slice(2)
const shortName = (name) => name.replace(/^app:\w+:/, '')
const nameWidth = Math.max(...names.map((name) => shortName(name).length)) + 3

const jobs = names.map((name) => ({ name, lines: [], began: performance.now(), code: undefined, took: 0 }))
const isDone = (job) => job.code !== undefined
const lastWords = (job) =>
   withoutMark(
      job.lines.map((line) => clean(line).trim()).findLast((line) => /[\p{L}\p{N}]/u.test(line) && !/^(\$|▸) /.test(line)) ?? '',
   )

function lineOf(job, frame) {
   const mark = !isDone(job) ? spinner(frame) : job.code === 0 ? green('✔') : red('✖')
   const note = isDone(job) && job.code !== 0 ? red('failed') : dim(cut(lastWords(job), width() - nameWidth - 12))
   return spread(
      `${mark} ${pad(shortName(job.name), nameWidth)}${note}`,
      dim(time(isDone(job) ? job.took : performance.now() - job.began)),
   )
}

function start(job) {
   const child = spawn('task', [job.name], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TASK_UI: 'plain' } })
   for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal))
   for (const stream of [child.stdout, child.stderr]) {
      let rest = ''
      stream.setEncoding('utf8')
      stream.on('data', (chunk) => {
         const parts = (rest + chunk).split('\n')
         rest = parts.pop()
         job.lines.push(...parts)
      })
      stream.on('end', () => rest && job.lines.push(rest))
   }
   return new Promise((resolve) => {
      child.on('error', (error) => {
         job.lines.push(error.message)
         resolve(127)
      })
      child.on('close', (status) => resolve(status ?? 1))
   }).then((code) => {
      job.code = code
      job.took = performance.now() - job.began
      if (plain) out.write(`${job.lines.join('\n')}\n${code === 0 ? '✔' : '✖'} ${job.name} ${time(job.took)}\n\n`)
   })
}

const failed = () => jobs.filter((job) => isDone(job) && job.code !== 0)

if (plain) {
   process.stderr.write(`▸ ${title}\n  $ task ${names.join(' ')}\n`)
   await Promise.all(jobs.map(start))
   if (failed().length > 0)
      process.stderr.write(
         `✖ ${failed()
            .map((job) => job.name)
            .join(', ')}\n`,
      )
} else {
   const run = openRun()
   saveRun({ ...run, steps: run.steps + jobs.length })
   const area = live(title, (frame, elapsed) => {
      const done = jobs.filter(isDone).length
      const head = spread(`${wave(frame)}  ${bold(cut(title, width() - 20))}`, blue(time(elapsed)))
      return rows() < jobs.length + 5
         ? [head]
         : [
              ...(run.steps > 0 ? [''] : []),
              head,
              progress(frame, done > 0 ? done / jobs.length : undefined, `${done}/${jobs.length}`),
              ...jobs.map((job) => lineOf(job, frame)),
           ]
   })
   await Promise.all(jobs.map(start))
   const mark = area.interrupted ? yellow('■') : failed().length > 0 ? red('✖') : green('✔')
   const rule = dim('─'.repeat(width()))
   const outputs = area.interrupted
      ? []
      : failed().map(
           (job) =>
              `\n  ${bold(shortName(job.name))}  ${dim(`$ task ${job.name}`)}\n  ${rule}\n${job.lines.join('\n')}\n  ${rule}\n`,
        )
   area.close(
      `${spread(`${mark} ${bold(title)}`, blue(time(area.elapsed())))}\n${jobs.map((job) => `${lineOf(job, 0)}\n`).join('')}${outputs.join('')}`,
   )
}
process.exitCode = failed().length > 0 ? 1 : 0
