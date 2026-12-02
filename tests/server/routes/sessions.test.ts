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
import { signedInAs } from '../../helpers/fakeCheckJwt'

// Swap the real Auth0 check for one where "Bearer auth0|alice" means alice
vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

// The seed gives alice sessions 1, 2 and 3, and bob session 4
const ALICE = signedInAs('auth0|alice')
const BOB = signedInAs('auth0|bob')

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

describe('GET /api/v1/sessions', () => {
  it("responds with only the user's sessions, newest first", async () => {
    const res = await request(server).get('/api/v1/sessions').set(ALICE)

    expect(res.status).toBe(200)
    expect(res.body.map((session: { id: number }) => session.id)).toEqual([
      3, 2, 1,
    ])
  })
})

describe('GET /api/v1/sessions/:id', () => {
  it('responds with the session', async () => {
    const res = await request(server).get('/api/v1/sessions/1').set(ALICE)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ id: 1, theme: 'forest' })
  })

  it('returns 404 when the session does not exist', async () => {
    const res = await request(server).get('/api/v1/sessions/999').set(ALICE)

    expect(res.status).toBe(404)
    expect(res.body.message).toBe('Session not found')
  })

  it('returns 400 when the id is not a number', async () => {
    const res = await request(server).get('/api/v1/sessions/abc').set(ALICE)

    expect(res.status).toBe(400)
  })
})

describe('POST /api/v1/sessions', () => {
  it('creates a session and returns it with 201', async () => {
    const res = await request(server)
      .post('/api/v1/sessions')
      .set(ALICE)
      .send({ focus_minutes: 25, break_minutes: 5, theme: 'ocean' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      id: 5,
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'ocean',
      ended_at: null,
    })
    const saved = await request(server).get('/api/v1/sessions/5').set(ALICE)
    expect(saved.body.theme).toBe('ocean')
  })

  it('defaults the theme to forest', async () => {
    const res = await request(server)
      .post('/api/v1/sessions')
      .set(ALICE)
      .send({ focus_minutes: 25, break_minutes: 5 })

    expect(res.status).toBe(201)
    expect(res.body.theme).toBe('forest')
  })

  it.each([
    ['a negative focus length', { focus_minutes: -1, break_minutes: 5 }],
    ['a focus length over 180', { focus_minutes: 181, break_minutes: 5 }],
    ['a break length over 60', { focus_minutes: 25, break_minutes: 61 }],
    ['a missing break length', { focus_minutes: 25 }],
    ['an unknown theme', { focus_minutes: 25, break_minutes: 5, theme: 'x' }],
    [
      'an image link that is not http(s)',
      { focus_minutes: 25, break_minutes: 5, image_url: 'javascript:1' },
    ],
  ])('returns 400 for %s', async (_, body) => {
    const res = await request(server)
      .post('/api/v1/sessions')
      .set(ALICE)
      .send(body)

    expect(res.status).toBe(400)
  })

  it('returns 400 for a body that is not JSON', async () => {
    const res = await request(server)
      .post('/api/v1/sessions')
      .set(ALICE)
      .set('Content-Type', 'application/json')
      .send('{not json')

    expect(res.status).toBe(400)
    expect(res.body.message).toBe('Invalid request body')
  })
})

describe('PATCH /api/v1/sessions/:id', () => {
  it('saves progress and returns 204', async () => {
    const res = await request(server)
      .patch('/api/v1/sessions/3')
      .set(ALICE)
      .send({
        intervals_completed: 2,
        total_focus_seconds: 1800,
        ended_at: '2026-11-22T21:00:00.000Z',
      })

    expect(res.status).toBe(204)
    const saved = await request(server).get('/api/v1/sessions/3').set(ALICE)
    expect(saved.body).toMatchObject({
      intervals_completed: 2,
      total_focus_seconds: 1800,
      ended_at: '2026-11-22T21:00:00.000Z',
    })
  })

  it('saves pasted image and music links', async () => {
    const res = await request(server)
      .patch('/api/v1/sessions/3')
      .set(ALICE)
      .send({
        image_url: 'https://example.com/lake.jpg',
        audio_url: 'https://example.com/rain.mp3',
      })

    expect(res.status).toBe(204)
    const saved = await request(server).get('/api/v1/sessions/3').set(ALICE)
    expect(saved.body.image_url).toBe('https://example.com/lake.jpg')
  })

  it('returns 404 when the session does not exist', async () => {
    const res = await request(server)
      .patch('/api/v1/sessions/999')
      .set(ALICE)
      .send({ intervals_completed: 1 })

    expect(res.status).toBe(404)
  })

  it.each([
    ['no known fields', { theme: 'ocean' }],
    ['negative focus seconds', { total_focus_seconds: -1 }],
    ['fractional intervals', { intervals_completed: 1.5 }],
    ['an invalid end time', { ended_at: 'not a date' }],
  ])('returns 400 for %s', async (_, body) => {
    const res = await request(server)
      .patch('/api/v1/sessions/3')
      .set(ALICE)
      .send(body)

    expect(res.status).toBe(400)
  })
})

describe('DELETE /api/v1/sessions/:id', () => {
  it('deletes the session and returns 204', async () => {
    const res = await request(server).delete('/api/v1/sessions/1').set(ALICE)

    expect(res.status).toBe(204)
    const missing = await request(server).get('/api/v1/sessions/1').set(ALICE)
    expect(missing.status).toBe(404)
  })

  it('returns 404 when the session does not exist', async () => {
    const res = await request(server).delete('/api/v1/sessions/999').set(ALICE)

    expect(res.status).toBe(404)
  })
})

describe('signing in', () => {
  it.each([
    ['GET', '/api/v1/sessions'],
    ['GET', '/api/v1/sessions/1'],
    ['POST', '/api/v1/sessions'],
    ['PATCH', '/api/v1/sessions/1'],
    ['DELETE', '/api/v1/sessions/1'],
  ] as const)('%s %s returns 401 without a token', async (method, url) => {
    const lower = method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'
    const res = await request(server)[lower](url)

    expect(res.status).toBe(401)
    expect(res.body.message).toBe('Please sign in to do that')
  })

  it('saves a new session to the signed-in user', async () => {
    const res = await request(server)
      .post('/api/v1/sessions')
      .set(BOB)
      .send({ focus_minutes: 25, break_minutes: 5 })

    expect(res.body.user_id).toBe('auth0|bob')
  })

  it("cannot see someone else's session", async () => {
    const res = await request(server).get('/api/v1/sessions/1').set(BOB)

    expect(res.status).toBe(404)
  })

  it("cannot change someone else's session", async () => {
    const res = await request(server)
      .patch('/api/v1/sessions/1')
      .set(BOB)
      .send({ intervals_completed: 9 })

    expect(res.status).toBe(404)
    const saved = await request(server).get('/api/v1/sessions/1').set(ALICE)
    expect(saved.body.intervals_completed).toBe(2)
  })

  it("cannot delete someone else's session", async () => {
    const res = await request(server).delete('/api/v1/sessions/1').set(BOB)

    expect(res.status).toBe(404)
    const saved = await request(server).get('/api/v1/sessions/1').set(ALICE)
    expect(saved.status).toBe(200)
  })
})

describe('unknown API routes', () => {
  it('return 404 JSON', async () => {
    const res = await request(server).get('/api/v1/nope')

    expect(res.status).toBe(404)
    expect(res.body.message).toBe('Not found')
  })
})

describe('rating a session', () => {
  it('saves the rating and changes nothing else', async () => {
    const before = await connection('sessions').where({ id: 1 }).first()

    const res = await request(server)
      .patch('/api/v1/sessions/1')
      .set(ALICE)
      .send({ rating: 4 })

    expect(res.status).toBe(204)
    expect(await connection('sessions').where({ id: 1 }).first()).toEqual({
      ...before,
      rating: 4,
    })
  })

  it("can't rate someone else's session", async () => {
    const res = await request(server)
      .patch('/api/v1/sessions/1')
      .set(BOB)
      .send({ rating: 1 })

    expect(res.status).toBe(404)
    const session = await connection('sessions').where({ id: 1 }).first()
    expect(session.rating).toBeNull()
  })

  it('saves a reflection and returns it with the session', async () => {
    const reflection = 'Studied biology. Finished chapter one.'
    const res = await request(server)
      .patch('/api/v1/sessions/1')
      .set(ALICE)
      .send({ reflection })

    expect(res.status).toBe(204)
    const saved = await request(server).get('/api/v1/sessions/1').set(ALICE)
    expect(saved.body).toMatchObject({ reflection, rating: null })
  })
})
