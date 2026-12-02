import { describe, expect, it } from 'vitest'
import { bodyOf, mockFetch } from '../../helpers/mockFetch'
import { makeSession } from '../../helpers/fixtures'
import {
  addSession,
  deleteSession,
  getSessionById,
  getSessions,
  updateSession,
} from '../../../client/apis/sessions'
import { ApiError } from '../../../client/apis/request'

describe('sessions api', () => {
  it('getSessions fetches the list', async () => {
    const fetchMock = mockFetch(() => ({ body: [makeSession()] }))

    expect(await getSessions()).toEqual([makeSession()])
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/sessions',
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('getSessionById fetches one session', async () => {
    const fetchMock = mockFetch(() => ({ body: makeSession({ id: 4 }) }))

    expect((await getSessionById(4)).id).toBe(4)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/sessions/4')
  })

  it('addSession POSTs the new session as JSON', async () => {
    const fetchMock = mockFetch(() => ({ status: 201, body: makeSession() }))
    const data = { focus_minutes: 25, break_minutes: 5, theme: 'dusk' as const }

    await addSession(data)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/sessions')
    expect(init?.method).toBe('POST')
    expect(bodyOf(init)).toEqual(data)
  })

  it('updateSession PATCHes and resolves with nothing on 204', async () => {
    const fetchMock = mockFetch(() => ({ status: 204 }))

    expect(await updateSession(3, { intervals_completed: 1 })).toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/sessions/3')
    expect(init?.method).toBe('PATCH')
    expect(bodyOf(init)).toEqual({ intervals_completed: 1 })
  })

  it('deleteSession sends DELETE', async () => {
    const fetchMock = mockFetch(() => ({ status: 204 }))

    await deleteSession(3)

    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE')
  })

  it('sends the token as a Bearer header when given one', async () => {
    const fetchMock = mockFetch(() => ({ body: [] }))

    await getSessions('abc123')

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<
      string,
      string
    >
    expect(headers.Authorization).toBe('Bearer abc123')
  })

  it('sends no Authorization header for a guest', async () => {
    const fetchMock = mockFetch(() => ({ status: 204 }))

    await deleteSession(3)

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<
      string,
      string
    >
    expect(headers).not.toHaveProperty('Authorization')
  })

  it('throws an ApiError with the server message and status', async () => {
    mockFetch(() => ({ status: 404, body: { message: 'Session not found' } }))

    const error = await getSessionById(99).catch((error) => error)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.message).toBe('Session not found')
    expect(error.status).toBe(404)
  })

  it('uses a friendly message when the error has no JSON body', async () => {
    mockFetch(() => ({ status: 500, body: undefined }))

    await expect(getSessions()).rejects.toThrow(
      'Something went wrong. Please try again.',
    )
  })
})
