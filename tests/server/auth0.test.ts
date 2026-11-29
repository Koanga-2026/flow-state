import request from 'supertest'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import server from '../../server/server'

// The real checkJwt: it rejects these before ever contacting Auth0
beforeAll(() => {
  vi.stubEnv('VITE_AUTH0_DOMAIN', 'example.au.auth0.com')
  vi.stubEnv('VITE_AUTH0_AUDIENCE', 'https://flowstate/api')
})

describe('checkJwt', () => {
  it('returns 401 JSON when there is no token', async () => {
    const res = await request(server).get('/api/v1/sessions')

    expect(res.status).toBe(401)
    expect(res.body.message).toBe('Please sign in to do that')
  })

  it('returns 401 JSON for a token that is not a real one', async () => {
    const res = await request(server)
      .get('/api/v1/sessions')
      .set('Authorization', 'Bearer not-a-real-token')

    expect(res.status).toBe(401)
    expect(res.body.message).toBe('Please sign in to do that')
  })
})
