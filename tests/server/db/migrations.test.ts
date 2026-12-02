import { afterEach, beforeEach, expect, it } from 'vitest'
import knex from 'knex'
import type { Knex } from 'knex'
import config from '../../../server/db/knexfile.js'

const NEW_MIGRATIONS = 7
const COLUMNS = ['id', 'user_id', 'focus_minutes', 'total_focus_seconds']

// The app's own connection is shared, so migrate a separate database
let db: Knex

beforeEach(async () => {
  db = knex(config.test)
  // Stop where the live database is now: sessions with a plain user_id
  await db.migrate.up()
  await db.migrate.up()
  const session = {
    focus_minutes: 25,
    break_minutes: 5,
    total_focus_seconds: 1500,
    started_at: '2026-11-29T09:00:00.000Z',
    created_at: '2026-11-29T09:00:00.000Z',
  }
  await db('sessions').insert([
    { ...session, user_id: 'google-oauth2|1' },
    {
      ...session,
      user_id: 'google-oauth2|1',
      created_at: '2026-11-28T09:00:00.000Z',
    },
    { ...session, user_id: 'auth0|2' },
    { ...session, user_id: null },
  ])
})

afterEach(async () => {
  await db.destroy()
})

it('keeps every session and adds a user for each owner', async () => {
  const before = await db('sessions').select(COLUMNS)
  await db.migrate.latest()

  expect(await db('sessions').select(COLUMNS)).toEqual(before)
  expect(await db('users').select('id', 'created_at').orderBy('id')).toEqual([
    { id: 'auth0|2', created_at: '2026-11-29T09:00:00.000Z' },
    { id: 'google-oauth2|1', created_at: '2026-11-28T09:00:00.000Z' },
  ])
})

it('can be undone and redone without losing sessions', async () => {
  const before = await db('sessions').select('*')
  await db.migrate.latest()
  expect(await db.schema.hasColumn('sessions', 'reflection')).toBe(true)
  for (let step = 0; step < NEW_MIGRATIONS; step++) await db.migrate.down()

  expect(await db('sessions').select('*')).toEqual(before)
  expect(await db.schema.hasTable('users')).toBe(false)

  await db.migrate.latest()
  expect(await db('users')).toHaveLength(2)
})
