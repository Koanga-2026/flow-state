import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import connection from '../../../server/db/connection'
import { addSession } from '../../../server/db/sessions'
import { ensureUser } from '../../../server/db/users'

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

describe('ensureUser', () => {
  it('saves someone new, with no display name yet', async () => {
    await ensureUser('google-oauth2|7')

    const user = await connection('users')
      .where({ id: 'google-oauth2|7' })
      .first()
    expect(user.display_name).toBeNull()
    expect(Date.parse(user.created_at)).not.toBeNaN()
  })

  it('leaves an existing user as they are', async () => {
    const before = await connection('users')
      .where({ id: 'auth0|alice' })
      .first()
    await ensureUser('auth0|alice')

    expect(
      await connection('users').where({ id: 'auth0|alice' }).first(),
    ).toEqual(before)
  })
})

describe('addSession', () => {
  const session = {
    focus_minutes: 25,
    break_minutes: 5,
    theme: 'lofi' as const,
  }

  it("saves a new person's first session, and them with it", async () => {
    const saved = await addSession(session, 'google-oauth2|8')

    expect(saved).toMatchObject({
      user_id: 'google-oauth2|8',
      flow_id: null,
      rating: null,
    })
    expect(
      await connection('users').where({ id: 'google-oauth2|8' }),
    ).toHaveLength(1)
  })

  it('does not add the same person twice', async () => {
    await addSession(session, 'google-oauth2|9')
    await addSession(session, 'google-oauth2|9')

    expect(
      await connection('users').where({ id: 'google-oauth2|9' }),
    ).toHaveLength(1)
  })
})
