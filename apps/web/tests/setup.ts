import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

const NAME = 'glava-test-'
const HOUR = 60 * 60 * 1000

// Bun tells nobody that the last test is over, so a run clears away what the earlier ones have left.
for (const name of readdirSync(tmpdir()).filter((one) => one.startsWith(NAME))) {
   const path = join(tmpdir(), name)
   if (Date.now() - statSync(path).mtimeMs > HOUR) {
      rmSync(path, { recursive: true, force: true })
   }
}

const probe = Bun.serve({ port: 0, fetch: () => new Response() })
const { port } = probe
void probe.stop(true)

// Every run gets data and an address of its own, never those of development.
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), NAME))
process.env.APP_URL = `http://localhost:${port}`
process.env.OPENROUTER_API_KEY = 'test'
