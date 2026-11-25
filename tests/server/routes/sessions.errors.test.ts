import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../../server/db/sessions'
import server from '../../../server/server'

// Every db function fails, to check each route answers with a 500
vi.mock('../../../server/db/sessions')

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const failure = new Error('Database unavailable')
  vi.mocked(db.getSessions).mockRejectedValue(failure)
  vi.mocked(db.getSessionById).mockRejectedValue(failure)
  vi.mocked(db.addSession).mockRejectedValue(failure)
  vi.mocked(db.updateSessionById).mockRejectedValue(failure)
  vi.mocked(db.deleteSessionById).mockRejectedValue(failure)
})

describe('when the database fails', () => {
  it.each([
    ['GET', '/api/v1/sessions', undefined],
    ['GET', '/api/v1/sessions/1', undefined],
    ['POST', '/api/v1/sessions', { focus_minutes: 25, break_minutes: 5 }],
    ['PATCH', '/api/v1/sessions/1', { intervals_completed: 1 }],
    ['DELETE', '/api/v1/sessions/1', undefined],
  ] as const)('%s %s returns 500 with a message', async (method, url, body) => {
    const call =
      request(server)[
        method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'
      ](url)
    const res = await (body ? call.send(body) : call)

    expect(res.status).toBe(500)
    expect(res.body.message).toMatch(/^Could not/)
    expect(console.error).toHaveBeenCalled()
  })
})
