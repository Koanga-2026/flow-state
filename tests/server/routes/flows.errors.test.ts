import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../../server/db/flows'
import server from '../../../server/server'
import { signedInAs } from '../../helpers/fakeCheckJwt'

// Every db function fails, to check each route answers with a 500
vi.mock('../../../server/db/flows')
vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const failure = new Error('Database unavailable')
  vi.mocked(db.getFlows).mockRejectedValue(failure)
  vi.mocked(db.addFlow).mockRejectedValue(failure)
  vi.mocked(db.getFlowById).mockRejectedValue(failure)
  vi.mocked(db.updateFlowById).mockRejectedValue(failure)
  vi.mocked(db.deleteFlowById).mockRejectedValue(failure)
})

describe('when the database fails', () => {
  it.each([
    ['GET', '/api/v1/flows', undefined],
    [
      'POST',
      '/api/v1/flows',
      { name: 'A', focus_minutes: 25, break_minutes: 5, theme: 'lofi' },
    ],
    ['PATCH', '/api/v1/flows/1', { name: 'A' }],
    ['DELETE', '/api/v1/flows/1', undefined],
  ] as const)('%s %s returns 500 with a message', async (method, url, body) => {
    const lower = method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'
    const call = request(server)[lower](url).set(signedInAs('auth0|alice'))
    const res = await (body ? call.send(body) : call)

    expect(res.status).toBe(500)
    expect(res.body.message).toMatch(/^Could not/)
    expect(console.error).toHaveBeenCalled()
  })
})
