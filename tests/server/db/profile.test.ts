import knex from 'knex'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '../../../server/db/knexfile.js'
import { getProfile, saveProfile } from '../../../server/db/users'

// A database of its own, as the db parameter allows
const db = knex(config.test)

beforeAll(async () => {
  await db.migrate.latest()
})

afterAll(async () => {
  await db.destroy()
})

describe('profiles', () => {
  it('are empty for someone the app has not met', async () => {
    expect(await getProfile('auth0|new', db)).toEqual({
      display_name: null,
      picture_url: null,
    })
  })

  it('are saved for someone new, then changed', async () => {
    const first = { display_name: 'Ana', picture_url: null }
    const second = { display_name: 'Ana P', picture_url: 'https://a.example/p' }

    await saveProfile('auth0|ana', first, db)
    expect(await getProfile('auth0|ana', db)).toEqual(first)
    await saveProfile('auth0|ana', second, db)
    expect(await getProfile('auth0|ana', db)).toEqual(second)
    expect(await db('users').where({ id: 'auth0|ana' })).toHaveLength(1)
  })
})
