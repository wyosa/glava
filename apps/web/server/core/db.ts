import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from 'drizzle-orm/bun-sqlite/migrator'
import { env } from './env'
import * as schema from './schema'

mkdirSync(env.dataDir, { recursive: true })

const sqlite = new Database(join(env.dataDir, 'glava.db'))
// The worker writes to the same file from its own process: WAL and the timeout let both work. The timeout goes first: when
// both start at once, even the switch to WAL has to wait for the other.
sqlite.run('pragma busy_timeout = 5000')
sqlite.run('pragma journal_mode = wal')
sqlite.run('pragma foreign_keys = on')

export const db = drizzle(sqlite, { schema, casing: 'snake_case' })

migrate(db, { migrationsFolder: resolve('server/migrations') })
