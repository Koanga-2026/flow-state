// Pseudocode:
//   shared   -> where the migrations and seeds folders are
//   development -> SQLite file server/db/dev.sqlite3
//   test        -> SQLite in memory (fresh and fast for every test run)
//   production  -> Postgres, using the DATABASE_URL environment variable

import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const shared = {
  migrations: { directory: join(__dirname, 'migrations') },
  seeds: { directory: join(__dirname, 'seeds') },
}

export default {
  development: {
    ...shared,
    client: 'better-sqlite3',
    useNullAsDefault: true,
    connection: { filename: join(__dirname, 'dev.sqlite3') },
  },

  test: {
    ...shared,
    client: 'better-sqlite3',
    useNullAsDefault: true,
    connection: { filename: ':memory:' },
  },

  // Render (or any host) provides DATABASE_URL for its Postgres database
  production: {
    ...shared,
    client: 'pg',
    connection: process.env.DATABASE_URL,
    pool: { min: 2, max: 10 },
  },
}
