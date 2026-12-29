// Shows what runs as a table, see step.sh: the containers of Compose, or what answers --format json the same way. Arguments
// that choose another output keep it.
import { spawnSync } from 'node:child_process'
import { bold, cyan, dim, green, heading, openRun, out, pad, red, spread, yellow } from './ui.mjs'

const [title, ...command] = process.argv.slice(2)
if (command.some((arg) => /^(-q|--quiet|--services|--format|--help|-h)\b/.test(arg))) {
   heading(title)
   process.exit(spawnSync(command[0], command.slice(1), { stdio: 'inherit' }).status ?? 1)
}

openRun()
const result = spawnSync(command[0], [...command.slice(1), '--format', 'json'], { encoding: 'utf8' })
if (result.status !== 0) {
   process.stderr.write(result.stderr || `${result.error?.message}\n`)
   process.exit(result.status ?? 127)
}
const containers = result.stdout
   .split('\n')
   .filter(Boolean)
   .map((line) => JSON.parse(line))
   .sort((a, b) => a.Service.localeCompare(b.Service))

function stateOf({ State, Health, ExitCode }) {
   if (State === 'running') {
      if (Health === 'unhealthy') return [red, 'unhealthy']
      if (Health === 'starting') return [yellow, 'starting']
      return [green, Health || 'running']
   }
   if (State === 'stopped') return [dim, 'stopped']
   if (State === 'exited') return ExitCode === 0 ? [dim, 'finished'] : [red, `exit ${ExitCode}`]
   return [State === 'restarting' ? red : yellow, State]
}

const addressesOf = ({ Publishers }) =>
   [
      ...new Set((Publishers ?? []).filter((port) => port.PublishedPort > 0).map((port) => `localhost:${port.PublishedPort}`)),
   ].join('  ')

const running = containers.filter((item) => item.State === 'running').length
out.write(`${spread(bold(title), dim(containers.length === 0 ? '' : `${running} of ${containers.length} running`))}\n`)
if (containers.length === 0) out.write(`  ${dim('nothing runs')}\n`)
const nameWidth = Math.max(0, ...containers.map((item) => item.Service.length)) + 3
for (const item of containers) {
   const [paint, state] = stateOf(item)
   const uptime = item.Status.replace(/^Up /, '').replace(/ \(.*\)$/, '')
   out.write(
      `${spread(`${paint('●')} ${pad(item.Service, nameWidth)}${paint(pad(state, 12))}${cyan(addressesOf(item))}`, dim(uptime))}\n`,
   )
}
out.write('\n')
