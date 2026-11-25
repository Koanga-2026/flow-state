import knex from 'knex'
import config from './knexfile.js'

type Environment = keyof typeof config

// Vitest sets NODE_ENV to 'test', so tests get an in-memory database
const environment = (process.env.NODE_ENV || 'development') as Environment

const connection = knex(config[environment])

export default connection
