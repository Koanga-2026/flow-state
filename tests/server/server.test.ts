import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import server from '../../server/server'
import { signedInAs } from '../helpers/fakeCheckJwt'

vi.mock('../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../server/auth0')>()),
  checkJwt: (await import('../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

const ALICE = signedInAs('auth0|alice')

describe.each(['/api/v1/sessions', '/api/v1/flows', '/api/v1/profile'])(
  '%s',
  (url) => {
    function send(body: string) {
      const agent = request(server)
      const call = url.endsWith('profile') ? agent.patch(url) : agent.post(url)
      return call.set(ALICE).set('Content-Type', 'application/json').send(body)
    }

    it('answers a request too big to read with JSON', async () => {
      const res = await send(JSON.stringify({ name: 'a'.repeat(70_000) }))

      expect(res.status).toBe(413)
      expect(res.body).toEqual({ message: 'Request too large' })
    })

    it('answers broken JSON with JSON', async () => {
      const res = await send('{"name":')

      expect(res.status).toBe(400)
      expect(res.body).toEqual({ message: 'Invalid request body' })
    })

    it.each(['null', '[]', '"text"', '5', ''])(
      'refuses %j as a body',
      async (body) => {
        const res = await send(body)

        expect(res.status).toBe(400)
        expect(res.body).toHaveProperty('message')
      },
    )
  },
)
