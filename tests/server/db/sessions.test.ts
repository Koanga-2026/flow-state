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

describe('getSessions', () => {
  it('returns every session, newest first', async () => {
    const sessions = await db.getSessions()

    expect(sessions).toHaveLength(3)
    expect(sessions.map((session) => session.id)).toEqual([3, 2, 1])
  })
})

describe('getSessionById', () => {
  it('returns the matching session', async () => {
    const session = await db.getSessionById(2)

    expect(session).toMatchObject({
      id: 2,
      focus_minutes: 50,
      break_minutes: 10,
      theme: 'ocean',
    })
  })

  it('returns undefined when the session does not exist', async () => {
    expect(await db.getSessionById(999)).toBeUndefined()
  })
})

describe('addSession', () => {
  it('saves a new session with defaults and timestamps', async () => {
    const session = await db.addSession({
      focus_minutes: 30,
      break_minutes: 5,
      theme: 'dusk',
    })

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
    expect(await db.getSessionById(session.id)).toEqual(session)
  })

  it('saves pasted image and music links', async () => {
    const session = await db.addSession({
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'forest',
      image_url: 'https://example.com/lake.jpg',
      audio_url: 'https://example.com/rain.mp3',
    })

    expect(session.image_url).toBe('https://example.com/lake.jpg')
    expect(session.audio_url).toBe('https://example.com/rain.mp3')
  })
})

describe('updateSessionById', () => {
  it('retains only five finished flows while preserving unfinished sessions', async () => {
    await connection('sessions').delete()
    const ids: number[] = []
    for (let i = 0; i < 7; i++) {
      const session = await db.addSession({
        focus_minutes: 25,
        break_minutes: 5,
        theme: 'forest',
      })
      ids.push(session.id)
      await db.updateSessionById(session.id, {
        ended_at: new Date().toISOString(),
      })
    }
    const active = await db.addSession({
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'forest',
    })
    const saved = await db.getSessions()
    expect(saved.map((session) => session.id)).toEqual([
      active.id,
      ...ids.slice(-5).reverse(),
    ])
    expect(await db.getSessionById(ids[0])).toBeUndefined()
  })

  it('changes only the given fields', async () => {
    const changed = await db.updateSessionById(3, {
      intervals_completed: 1,
      ended_at: '2026-11-22T21:00:00.000Z',
    })

    expect(changed).toBe(1)
    expect(await db.getSessionById(3)).toMatchObject({
      intervals_completed: 1,
      total_focus_seconds: 420,
      ended_at: '2026-11-22T21:00:00.000Z',
    })
  })

  it('returns 0 when the session does not exist', async () => {
    expect(await db.updateSessionById(999, { intervals_completed: 1 })).toBe(0)
  })
})

describe('deleteSessionById', () => {
  it('removes the session', async () => {
    expect(await db.deleteSessionById(1)).toBe(1)
    expect(await db.getSessionById(1)).toBeUndefined()
    expect(await db.getSessions()).toHaveLength(2)
  })

  it('returns 0 when the session does not exist', async () => {
    expect(await db.deleteSessionById(999)).toBe(0)
  })
})
