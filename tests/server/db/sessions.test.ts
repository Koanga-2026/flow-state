import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import connection from '../../../server/db/connection'
import * as db from '../../../server/db/sessions'

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

// The seed gives alice sessions 1, 2 and 3, and bob session 4
const ALICE = 'auth0|alice'
const BOB = 'auth0|bob'

describe('getSessions', () => {
  it("returns only that user's sessions, newest first", async () => {
    const sessions = await db.getSessions(ALICE)

    expect(sessions).toHaveLength(3)
    expect(sessions.map((session) => session.id)).toEqual([3, 2, 1])
  })
})

describe('getSessionById', () => {
  it('returns the matching session', async () => {
    const session = await db.getSessionById(2, ALICE)

    expect(session).toMatchObject({
      id: 2,
      focus_minutes: 50,
      break_minutes: 10,
      theme: 'ocean',
    })
  })

  it('returns undefined when the session does not exist', async () => {
    expect(await db.getSessionById(999, ALICE)).toBeUndefined()
  })
})

describe('addSession', () => {
  it('saves a new session with defaults and timestamps', async () => {
    const session = await db.addSession(
      {
        focus_minutes: 30,
        break_minutes: 5,
        theme: 'dusk',
      },
      ALICE,
    )

    expect(session).toMatchObject({
      focus_minutes: 30,
      break_minutes: 5,
      theme: 'dusk',
      intervals_completed: 0,
      total_focus_seconds: 0,
      image_url: null,
      audio_url: null,
      ended_at: null,
    })
    expect(new Date(session.started_at).toISOString()).toBe(session.started_at)
    expect(session.created_at).toBe(session.started_at)
    expect(await db.getSessionById(session.id, ALICE)).toEqual(session)
  })

  it('saves pasted image and music links', async () => {
    const session = await db.addSession(
      {
        focus_minutes: 25,
        break_minutes: 5,
        theme: 'forest',
        image_url: 'https://example.com/lake.jpg',
        audio_url: 'https://example.com/rain.mp3',
      },
      ALICE,
    )

    expect(session.image_url).toBe('https://example.com/lake.jpg')
    expect(session.audio_url).toBe('https://example.com/rain.mp3')
  })
})

// The seed gives alice flow 1 ("Morning writing") and bob flow 3
describe('a session started from a flow', () => {
  const data = { focus_minutes: 40, break_minutes: 8, theme: 'lofi' as const }

  it("remembers the flow and its name, whatever the flow's lengths", async () => {
    const session = await db.addSession({ ...data, flow_id: 1 }, ALICE)

    expect(session).toMatchObject({
      flow_id: 1,
      flow_name: 'Morning writing',
      focus_minutes: 40,
    })
  })

  it('keeps that name when the flow is renamed or deleted', async () => {
    const { id } = await db.addSession({ ...data, flow_id: 1 }, ALICE)

    await connection('flows').where({ id: 1 }).update({ name: 'Renamed' })
    expect(await db.getSessionById(id, ALICE)).toMatchObject({
      flow_name: 'Morning writing',
    })
    await connection('flows').where({ id: 1 }).delete()
    expect(await db.getSessionById(id, ALICE)).toMatchObject({
      flow_id: null,
      flow_name: 'Morning writing',
    })
  })

  it.each([
    ["someone else's flow", 3],
    ["someone else's public flow", 2],
    ['a flow that was deleted', 999],
  ])('still starts, without a link, for %s', async (_, flow_id) => {
    const userId = flow_id === 2 ? BOB : ALICE
    const session = await db.addSession({ ...data, flow_id }, userId)

    expect(session).toMatchObject({ flow_id: null, flow_name: null })
  })

  it('has no flow when started from the Session page', async () => {
    const session = await db.addSession(data, ALICE)

    expect(session).toMatchObject({ flow_id: null, flow_name: null })
  })
})

describe('updateSessionById', () => {
  it('keeps every finished session (nothing is deleted automatically)', async () => {
    for (let i = 0; i < 7; i++) {
      const session = await db.addSession(
        { focus_minutes: 25, break_minutes: 5, theme: 'forest' },
        ALICE,
      )
      await db.updateSessionById(session.id, ALICE, {
        ended_at: new Date().toISOString(),
      })
    }

    expect(await db.getSessions(ALICE)).toHaveLength(10)
  })

  it("does not change someone else's session", async () => {
    expect(await db.updateSessionById(1, BOB, { intervals_completed: 9 })).toBe(
      0,
    )
    expect(await db.getSessionById(1, ALICE)).toMatchObject({
      intervals_completed: 2,
    })
  })

  it('changes only the given fields', async () => {
    const changed = await db.updateSessionById(3, ALICE, {
      intervals_completed: 1,
      ended_at: '2026-11-22T21:00:00.000Z',
    })

    expect(changed).toBe(1)
    expect(await db.getSessionById(3, ALICE)).toMatchObject({
      intervals_completed: 1,
      total_focus_seconds: 420,
      ended_at: '2026-11-22T21:00:00.000Z',
    })
  })

  it('returns 0 when the session does not exist', async () => {
    expect(
      await db.updateSessionById(999, ALICE, { intervals_completed: 1 }),
    ).toBe(0)
  })
})

describe('deleteSessionById', () => {
  it("does not delete someone else's session", async () => {
    expect(await db.deleteSessionById(1, BOB)).toBe(0)
    expect(await db.getSessionById(1, ALICE)).toBeDefined()
  })

  it('removes the session', async () => {
    expect(await db.deleteSessionById(1, ALICE)).toBe(1)
    expect(await db.getSessionById(1, ALICE)).toBeUndefined()
    expect(await db.getSessions(ALICE)).toHaveLength(2)
  })

  it('returns 0 when the session does not exist', async () => {
    expect(await db.deleteSessionById(999, ALICE)).toBe(0)
  })
})
