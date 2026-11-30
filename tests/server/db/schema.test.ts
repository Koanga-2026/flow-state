import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import connection from '../../../server/db/connection'
import { THEMES } from '../../../models/session'
import { VISIBILITIES } from '../../../models/flow'

// The seed gives alice flows 1 (private) and 2 (public) and sessions 1 to 3,
// and bob flow 3, session 4 and a favourite of flow 2
const ALICE = 'auth0|alice'
const BOB = 'auth0|bob'
const NOW = '2026-12-01T00:00:00.000Z'

const newFlow = {
  user_id: ALICE,
  name: 'Evening reading',
  focus_minutes: 30,
  break_minutes: 5,
  theme: THEMES[0],
  created_at: NOW,
  updated_at: NOW,
}

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

describe('flows', () => {
  it('are private unless shared', async () => {
    const [flow] = await connection('flows').insert(newFlow).returning('*')

    expect(flow.visibility).toBe('private')
  })

  it.each(VISIBILITIES)('can be %s', async (visibility) => {
    const [flow] = await connection('flows')
      .insert({ ...newFlow, visibility })
      .returning('*')

    expect(flow.visibility).toBe(visibility)
  })

  it('reject any other visibility', async () => {
    await expect(
      connection('flows').insert({ ...newFlow, visibility: 'friends' }),
    ).rejects.toThrow()
  })

  it('need an owner who exists', async () => {
    await expect(
      connection('flows').insert({ ...newFlow, user_id: 'auth0|nobody' }),
    ).rejects.toThrow()
  })
})

describe('flow_favourites', () => {
  it("can be your own flow or someone else's", async () => {
    await connection('flow_favourites').insert([
      { user_id: ALICE, flow_id: 1, created_at: NOW },
      { user_id: ALICE, flow_id: 2, created_at: NOW },
    ])

    expect(await connection('flow_favourites')).toHaveLength(3)
  })

  it('count once per person and flow', async () => {
    await expect(
      connection('flow_favourites').insert({
        user_id: BOB,
        flow_id: 2,
        created_at: NOW,
      }),
    ).rejects.toThrow()
  })

  it('go when the flow is deleted', async () => {
    await connection('flows').where({ id: 2 }).delete()

    expect(await connection('flow_favourites')).toHaveLength(0)
  })
})

describe('sessions', () => {
  it.each([1, 5])('can be rated %i', async (rating) => {
    await connection('sessions').where({ id: 1 }).update({ rating })

    const session = await connection('sessions').where({ id: 1 }).first()
    expect(session.rating).toBe(rating)
  })

  it.each([0, 6])('reject a rating of %i', async (rating) => {
    await expect(
      connection('sessions').where({ id: 1 }).update({ rating }),
    ).rejects.toThrow()
  })

  it('stay the same when their flow is edited or deleted', async () => {
    await connection('sessions')
      .where({ id: 4 })
      .update({ flow_id: 2, rating: 4 })
    const before = await connection('sessions').where({ id: 4 }).first()

    await connection('flows').where({ id: 2 }).update({ focus_minutes: 90 })
    expect(await connection('sessions').where({ id: 4 }).first()).toEqual(
      before,
    )

    await connection('flows').where({ id: 2 }).delete()
    expect(await connection('sessions').where({ id: 4 }).first()).toEqual({
      ...before,
      flow_id: null,
    })
  })

  it('give a flow its average rating', async () => {
    await connection('sessions')
      .where({ id: 1 })
      .update({ flow_id: 2, rating: 5 })
    await connection('sessions')
      .where({ id: 4 })
      .update({ flow_id: 2, rating: 2 })

    const score = await connection('sessions')
      .where({ flow_id: 2 })
      .avg('rating as average')
      .first()
    expect(Number(score?.average)).toBe(3.5)
  })
})

describe('deleting a user', () => {
  it("deletes what is theirs and keeps everyone else's", async () => {
    await connection('sessions').where({ id: 4 }).update({ flow_id: 2 })
    await connection('users').where({ id: ALICE }).delete()

    const sessions = await connection('sessions')
    expect(sessions).toHaveLength(1)
    expect(sessions[0]).toMatchObject({ id: 4, user_id: BOB, flow_id: null })
    expect((await connection('flows')).map((flow) => flow.id)).toEqual([3])
    expect(await connection('flow_favourites')).toHaveLength(0)
  })
})

describe('changing a user id', () => {
  it('updates everything they own', async () => {
    await connection('users').where({ id: BOB }).update({ id: 'apple|bob' })

    for (const table of ['sessions', 'flows', 'flow_favourites']) {
      expect(
        await connection(table).where({ user_id: 'apple|bob' }),
      ).toHaveLength(1)
    }
  })
})
