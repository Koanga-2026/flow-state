import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import connection from '../../../server/db/connection'
import * as db from '../../../server/db/flows'

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

// The seed gives alice flows 1 (private) and 2 (public), and bob flow 3
const ALICE = 'auth0|alice'
const BOB = 'auth0|bob'
const NEW_FLOW = {
  name: 'Evening reading',
  focus_minutes: 30,
  break_minutes: 6,
  theme: 'dusk' as const,
}

async function flowInTable(id: number) {
  return connection('flows').where({ id }).first()
}

describe('getFlows', () => {
  it("returns only that user's flows, newest first", async () => {
    const ids = (await db.getFlows(ALICE)).map((flow) => flow.id)

    expect(ids).toEqual([2, 1])
  })

  it('returns none for someone new', async () => {
    expect(await db.getFlows('auth0|new')).toEqual([])
  })
})

describe('getFlowById', () => {
  it('returns your own flow', async () => {
    expect(await db.getFlowById(1, ALICE)).toMatchObject({ id: 1 })
  })

  it.each([1, 2])("does not return someone else's (%i)", async (id) => {
    expect(await db.getFlowById(id, BOB)).toBeUndefined()
  })
})

describe('addFlow', () => {
  it('saves a private flow, for the person it is given', async () => {
    const flow = await db.addFlow(NEW_FLOW, BOB)

    expect(flow).toMatchObject({
      ...NEW_FLOW,
      user_id: BOB,
      visibility: 'private',
      image_url: null,
      audio_url: null,
    })
    expect(flow.created_at).toBe(flow.updated_at)
  })
})

describe('updateFlowById', () => {
  it('changes only the given fields', async () => {
    expect(await db.updateFlowById(1, ALICE, { name: 'Renamed' })).toBe(1)

    expect(await flowInTable(1)).toMatchObject({
      name: 'Renamed',
      focus_minutes: 40,
      theme: 'lofi',
    })
  })

  it.each([1, 2])("does not change someone else's (%i)", async (id) => {
    const before = await flowInTable(id)

    expect(await db.updateFlowById(id, BOB, { name: 'Mine now' })).toBe(0)
    expect(await flowInTable(id)).toEqual(before)
  })
})

describe('deleteFlowById', () => {
  it('deletes your own flow', async () => {
    expect(await db.deleteFlowById(1, ALICE)).toBe(1)
    expect(await flowInTable(1)).toBeUndefined()
  })

  it.each([1, 2])("does not delete someone else's (%i)", async (id) => {
    expect(await db.deleteFlowById(id, BOB)).toBe(0)
    expect(await flowInTable(id)).toBeDefined()
  })
})

describe('isFileInUse', () => {
  const FILES = {
    image_url: 'https://mine/a.jpg',
    audio_url: 'https://mine/a.mp3',
  }

  beforeEach(async () => {
    await connection('flows').where({ id: 1 }).update(FILES)
  })

  it.each(Object.values(FILES))(
    'finds %s in one of your flows',
    async (url) => {
      expect(await db.isFileInUse(url, ALICE)).toBe(true)
    },
  )

  it('does not count a file no flow uses', async () => {
    expect(await db.isFileInUse('https://mine/b.jpg', ALICE)).toBe(false)
  })

  it("does not look in someone else's flows", async () => {
    expect(await db.isFileInUse(FILES.image_url, BOB)).toBe(false)
  })
})
