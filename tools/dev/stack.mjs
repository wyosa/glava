// Runs the app and the worker of development in the background: stack.mjs start|stop <service>, ps, logs. What runs is found
// by its command line and its folder, not by a file with a PID, so a process that was started by hand is seen too, and one
// of another copy of the repository is left alone.
import { spawn, spawnSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const webDir = join(import.meta.dir, '../../apps/web')
// The same rules as in apps/web: server/core/env.ts for the folder, Nuxt for the port.
export const dataDir = resolve(webDir, process.env.DATA_DIR || '../../data')
export const port = Number(process.env.NUXT_PORT || process.env.NITRO_PORT || process.env.PORT || 3100)
const logsDir = join(dataDir, 'logs')

export const services = {
   app: { script: 'dev', pattern: /^bun --bun nuxt dev|^node \S*\/nuxt dev/, startLimit: 120_000 },
   worker: { script: 'worker', pattern: /^bun --watch server\/worker\.ts/, startLimit: 20_000 },
}
const logOf = (name) => join(logsDir, `${name}.log`)
// As docker compose logs writes them, so tools/task draws both the same way.
const logLine = (name, line) => `${name.padEnd(6)} | ${line}`

function run(command, ...args) {
   const result = spawnSync(command, args, { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } })
   if (result.error) throw new Error(`${command}: ${result.error.message}`)
   return result.stdout
}

function processes() {
   return run('ps', '-axo', 'pid=,ppid=,etime=,args=')
      .split('\n')
      .map((line) => line.match(/^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/))
      .filter(Boolean)
      .map(([, pid, parent, uptime, args]) => ({ pid: Number(pid), parent: Number(parent), uptime, args }))
}

function foldersOf(pids) {
   const folders = new Map()
   if (pids.length === 0) return folders
   let pid
   for (const line of run('lsof', '-a', '-d', 'cwd', '-Fpn', '-p', pids.join(',')).split('\n')) {
      if (line.startsWith('p')) pid = Number(line.slice(1))
      if (line.startsWith('n')) folders.set(pid, line.slice(1))
   }
   return folders
}

export function running(name) {
   const found = processes().filter((item) => services[name].pattern.test(item.args))
   const folders = foldersOf(found.map((item) => item.pid))
   return found.filter((item) => folders.get(item.pid) === webDir)
}

function withDescendants(roots) {
   const all = processes()
   const pids = new Set(roots.map((item) => item.pid))
   for (let size = 0; size !== pids.size;) {
      size = pids.size
      for (const item of all) if (pids.has(item.parent)) pids.add(item.pid)
   }
   return [...pids]
}

function isAlive(pid) {
   try {
      process.kill(pid, 0)
      return true
   } catch {
      return false
   }
}

function kill(pids, signal) {
   for (const pid of pids) {
      try {
         process.kill(pid, signal)
      } catch {
         // It has ended by itself.
      }
   }
}

async function waitFor(check, limit) {
   const deadline = Date.now() + limit
   while (Date.now() < deadline) {
      if (await check()) return true
      await Bun.sleep(100)
   }
   return false
}

export async function answers() {
   try {
      return (await fetch(`http://localhost:${port}/api/health`, { signal: AbortSignal.timeout(3000) })).ok
   } catch {
      return false
   }
}

function fail(message) {
   console.error(message)
   process.exit(1)
}

const place = (name) => (name === 'app' ? `http://localhost:${port}` : 'takes one job at a time')

async function start(name) {
   if (running(name).length > 0) {
      if (name === 'app' && !(await waitFor(answers, 30_000)))
         fail(`The app runs but does not answer on port ${port}. See task dev:logs, then task dev:restart.`)
      return console.log(`already running, ${place(name)}`)
   }
   if (name === 'app') {
      const [stranger] = run('lsof', '-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN').split('\n').filter(Boolean)
      if (stranger) fail(`Port ${port} is taken by another program: ${run('ps', '-o', 'pid=,args=', '-p', stranger).trim()}`)
   }

   // The log holds one run. It may hold the link for the first admin, so only you read it.
   mkdirSync(logsDir, { recursive: true, mode: 0o700 })
   const log = openSync(logOf(name), 'w', 0o600)
   // A group of its own: neither Ctrl+C nor a closed terminal reaches it.
   const child = spawn('bun', ['run', services[name].script], { cwd: webDir, detached: true, stdio: ['ignore', log, log] })
   closeSync(log)
   let ended = false
   child.on('error', () => (ended = true))
   child.on('exit', () => (ended = true))

   // What it says while it starts, up to the last whole line.
   let told = 0
   const tell = () => {
      const text = readFileSync(logOf(name), 'utf8')
      const end = text.lastIndexOf('\n') + 1
      if (end > told)
         console.log(
            text
               .slice(told, end - 1)
               .split('\n')
               .map((line) => logLine(name, line))
               .join('\n'),
         )
      told = Math.max(told, end)
   }

   const began = Date.now()
   // The worker has nothing to answer with: it is up when it has outlived its start.
   const isUp = name === 'app' ? answers : () => running(name).length > 0 && Date.now() - began > 1500
   const up = await waitFor(async () => {
      tell()
      return ended || (await isUp())
   }, services[name].startLimit)
   tell()
   if (ended || !up) {
      if (!ended) kill(withDescendants([{ pid: child.pid }]), 'SIGTERM')
      fail(ended ? 'It has stopped right after the start.' : 'It did not answer in time.')
   }
   child.unref()
   console.log(place(name))
   process.exit(0)
}

async function stop(name) {
   const roots = running(name)
   if (roots.length === 0) return console.log('was not running')
   // Found before the end of their parents, after which nobody could tell whose they are.
   const pids = withDescendants(roots)
   kill(
      roots.map((item) => item.pid),
      'SIGTERM',
   )
   const ended = () => !pids.some(isAlive)
   if (!(await waitFor(ended, 5000))) {
      kill(pids, 'SIGTERM')
      if (!(await waitFor(ended, 5000))) kill(pids, 'SIGKILL')
   }
   if (!(await waitFor(ended, 2000))) fail(`Still running: ${pids.filter(isAlive).join(', ')}`)
   console.log('stopped')
}

// ps writes how long a process lives as [[days-]hours:]minutes:seconds.
function uptimeOf(value) {
   const [, days = 0, hours = 0, minutes] = value.match(/^(?:(\d+)-)?(?:(\d+):)?(\d+):\d+$/) ?? []
   const [count, unit] = Number(days) ? [days, 'day'] : Number(hours) ? [hours, 'hour'] : [minutes, 'minute']
   return Number(count) === 0 ? 'just started' : `${Number(count)} ${unit}${Number(count) === 1 ? '' : 's'}`
}

// The fields are those of docker compose ps, so tools/task/ps.mjs draws both.
async function list(asJson) {
   for (const name of Object.keys(services)) {
      const [first] = running(name)
      const health = first && name === 'app' ? ((await answers()) ? 'healthy' : 'unhealthy') : ''
      const item = {
         Service: name,
         State: first ? 'running' : 'stopped',
         Health: health,
         Status: first ? uptimeOf(first.uptime) : '',
         Publishers: first && name === 'app' ? [{ PublishedPort: port }] : [],
      }
      console.log(
         asJson
            ? JSON.stringify(item)
            : `${name.padEnd(9)}${(health || item.State).padEnd(11)}${first ? `pid ${first.pid}  ${item.Status}` : ''}`.trimEnd(),
      )
   }
}

function logs(names) {
   mkdirSync(logsDir, { recursive: true, mode: 0o700 })
   const follow = names.includes('--follow')
   const wanted = names.filter((name) => name !== '--follow')
   for (const name of wanted.length > 0 ? wanted.map(known) : Object.keys(services)) {
      closeSync(openSync(logOf(name), 'a', 0o600))
      // -F goes on with the new file after a restart.
      const tail = spawn('tail', ['-n', '100', ...(follow ? ['-F'] : []), logOf(name)], { stdio: ['ignore', 'pipe', 'ignore'] })
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => tail.kill())
      let rest = ''
      tail.stdout.setEncoding('utf8')
      tail.stdout.on('data', (chunk) => {
         const parts = (rest + chunk).split('\n')
         rest = parts.pop()
         for (const line of parts) console.log(logLine(name, line))
      })
   }
}

function known(name) {
   if (!Object.hasOwn(services, name ?? ''))
      fail(`There is no service "${name ?? ''}", only ${Object.keys(services).join(' and ')}.`)
   return name
}

if (import.meta.main) {
   const [command, ...args] = process.argv.slice(2)
   if (command === 'start') await start(known(args[0]))
   else if (command === 'stop') await stop(known(args[0]))
   else if (command === 'ps') await list(args.includes('json'))
   else if (command === 'logs') logs(args)
   else fail('usage: stack.mjs start|stop <service>, ps [--format json], logs [--follow] [service]')
}
