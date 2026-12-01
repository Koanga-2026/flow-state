import request from 'supertest'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import connection from '../../../server/db/connection'
import server from '../../../server/server'
import { deleteFile } from '../../../server/storage'
import { signedInAs } from '../../helpers/fakeCheckJwt'

// Swap the real Auth0 check for one where "Bearer auth0|alice" means alice
vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

// Real storage is tested on its own. Here alice owns "https://mine/..."
vi.mock('../../../server/storage', () => ({
  LOCAL_UPLOADS: 'uploads',
  isOwnFile: (url: string, kind: string, userId: string) =>
    userId === 'auth0|alice' && url.startsWith(`https://mine/${kind}`),
  deleteFile: vi.fn(async () => {}),
}))

// The seed gives alice flows 1 (private) and 2 (public), and bob flow 3
const ALICE = signedInAs('auth0|alice')
const BOB = signedInAs('auth0|bob')
const NEW_FLOW = {
  name: 'Evening reading',
  focus_minutes: 30,
  break_minutes: 6,
  theme: 'dusk',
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

async function idsFor(user: typeof ALICE) {
  const res = await request(server).get('/api/v1/flows').set(user)
  return res.body.map((flow: { id: number }) => flow.id)
}

describe('GET /api/v1/flows', () => {
  it("responds with only the user's flows, newest first", async () => {
    const res = await request(server).get('/api/v1/flows').set(ALICE)

    expect(res.status).toBe(200)
    expect(res.body.map((flow: { id: number }) => flow.id)).toEqual([2, 1])
  })

  it("leaves out someone else's flows, even public ones", async () => {
    expect(await idsFor(BOB)).toEqual([3])
  })
})

describe('POST /api/v1/flows', () => {
  it('saves a private flow to the account', async () => {
    const res = await request(server)
      .post('/api/v1/flows')
      .set(ALICE)
      .send({ ...NEW_FLOW, user_id: 'auth0|bob', visibility: 'public' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      ...NEW_FLOW,
      user_id: 'auth0|alice',
      visibility: 'private',
    })
    expect(await idsFor(ALICE)).toEqual([res.body.id, 2, 1])
    expect(await idsFor(BOB)).toEqual([3])
  })

  it('works for someone who has never saved anything', async () => {
    const res = await request(server)
      .post('/api/v1/flows')
      .set(signedInAs('auth0|new'))
      .send(NEW_FLOW)

    expect(res.status).toBe(201)
  })

  it('returns 400 for an invalid flow', async () => {
    const res = await request(server)
      .post('/api/v1/flows')
      .set(ALICE)
      .send({ ...NEW_FLOW, name: ' ' })

    expect(res.status).toBe(400)
    expect(await idsFor(ALICE)).toEqual([2, 1])
  })
})

describe('PATCH /api/v1/flows/:id', () => {
  it('changes the given fields and the updated time', async () => {
    const res = await request(server)
      .patch('/api/v1/flows/1')
      .set(ALICE)
      .send({ name: 'Late writing', theme: 'forest' })

    expect(res.status).toBe(204)
    const flow = await connection('flows').where({ id: 1 }).first()
    expect(flow).toMatchObject({
      name: 'Late writing',
      theme: 'forest',
      focus_minutes: 40,
      created_at: '2026-11-24T09:00:00.000Z',
    })
    expect(flow.updated_at > flow.created_at).toBe(true)
  })

  it.each([1, 2])("can't change someone else's flow (%i)", async (id) => {
    const res = await request(server)
      .patch(`/api/v1/flows/${id}`)
      .set(BOB)
      .send({ name: 'Mine now' })

    expect(res.status).toBe(404)
    const flow = await connection('flows').where({ id }).first()
    expect(flow.name).not.toBe('Mine now')
  })

  it('returns 400 for a bad id or nothing to change', async () => {
    const badId = await request(server)
      .patch('/api/v1/flows/abc')
      .set(ALICE)
      .send({ name: 'Fine' })
    const nothing = await request(server)
      .patch('/api/v1/flows/1')
      .set(ALICE)
      .send({ visibility: 'public' })

    expect(badId.status).toBe(400)
    expect(nothing.status).toBe(400)
  })
})

describe('DELETE /api/v1/flows/:id', () => {
  it('deletes the flow and keeps its past sessions', async () => {
    await connection('sessions').where({ id: 1 }).update({ flow_id: 1 })

    const res = await request(server).delete('/api/v1/flows/1').set(ALICE)

    expect(res.status).toBe(204)
    expect(await idsFor(ALICE)).toEqual([2])
    const session = await connection('sessions').where({ id: 1 }).first()
    expect(session).toMatchObject({ flow_id: null, focus_minutes: 25 })
  })

  it.each([1, 2])("can't delete someone else's flow (%i)", async (id) => {
    const res = await request(server).delete(`/api/v1/flows/${id}`).set(BOB)

    expect(res.status).toBe(404)
    expect(await idsFor(ALICE)).toEqual([2, 1])
  })

  it('returns 400 for a bad id and 404 for a missing flow', async () => {
    const badId = await request(server).delete('/api/v1/flows/abc').set(ALICE)
    const missing = await request(server).delete('/api/v1/flows/999').set(ALICE)

    expect(badId.status).toBe(400)
    expect(missing.status).toBe(404)
  })
})

describe('pictures and music', () => {
  const FILES = {
    image_url: 'https://mine/picture/1.jpg',
    audio_url: 'https://mine/music/1.mp3',
  }

  beforeEach(() => {
    vi.mocked(deleteFile).mockReset()
  })

  it('saves the files the user uploaded', async () => {
    const res = await request(server)
      .post('/api/v1/flows')
      .set(ALICE)
      .send({ ...NEW_FLOW, ...FILES })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject(FILES)
  })

  it.each([
    [
      'a link to somewhere else',
      { image_url: 'https://tracker.example/1.jpg' },
    ],
    ['music as a picture', { image_url: FILES.audio_url }],
    ['a picture as music', { audio_url: FILES.image_url }],
  ])('refuses %s', async (_, file) => {
    const post = await request(server)
      .post('/api/v1/flows')
      .set(ALICE)
      .send({ ...NEW_FLOW, ...file })
    const patch = await request(server)
      .patch('/api/v1/flows/1')
      .set(ALICE)
      .send(file)

    expect(post.status).toBe(400)
    expect(patch.status).toBe(400)
  })

  it("refuses someone else's files", async () => {
    const res = await request(server)
      .patch('/api/v1/flows/3')
      .set(BOB)
      .send(FILES)

    expect(res.status).toBe(400)
  })

  it('deletes a replaced file, but not one that stays', async () => {
    await connection('flows').where({ id: 1 }).update(FILES)

    await request(server)
      .patch('/api/v1/flows/1')
      .set(ALICE)
      .send({ name: 'Same files', audio_url: 'https://mine/music/2.mp3' })

    expect(vi.mocked(deleteFile).mock.calls).toEqual([
      [FILES.audio_url, 'auth0|alice'],
    ])
  })

  it('deletes both files with their flow', async () => {
    await connection('flows').where({ id: 1 }).update(FILES)

    await request(server).delete('/api/v1/flows/1').set(ALICE)

    expect(deleteFile).toHaveBeenCalledTimes(2)
  })

  it('still deletes the flow when its file cannot be deleted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(deleteFile).mockRejectedValue(new Error('R2 is down'))
    await connection('flows').where({ id: 1 }).update(FILES)

    const res = await request(server).delete('/api/v1/flows/1').set(ALICE)

    expect(res.status).toBe(204)
    expect(await idsFor(ALICE)).toEqual([2])
  })
})

describe('without signing in', () => {
  it.each([
    ['get', '/api/v1/flows'],
    ['post', '/api/v1/flows'],
    ['patch', '/api/v1/flows/1'],
    ['delete', '/api/v1/flows/1'],
  ] as const)('%s %s returns 401', async (method, url) => {
    const res = await request(server)[method](url)

    expect(res.status).toBe(401)
  })
})
