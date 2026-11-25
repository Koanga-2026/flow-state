// Pseudocode:
//   read NODE_ENV (development if not set)
//   -> pick the matching settings from the knexfile
//      development: SQLite file, test: in-memory SQLite, production: Postgres
//   -> create one shared Knex connection and export it

import knex from 'knex'
import config from './knexfile.js'

type Environment = keyof typeof config

// Vitest sets NODE_ENV to 'test', so tests get an in-memory database
const environment = (process.env.NODE_ENV || 'development') as Environment

const connection = knex(config[environment])

export default connection
