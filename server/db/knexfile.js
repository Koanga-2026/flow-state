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
}
