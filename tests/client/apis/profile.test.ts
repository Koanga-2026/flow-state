import { describe, expect, it } from 'vitest'
import { requestProfile } from '../../../client/apis/profile'
import { bodyOf, mockFetch } from '../../helpers/mockFetch'

const PROFILE = { display_name: 'Alice', picture_url: null }
const CHANGES = { display_name: 'Alice Lee', picture_url: '' }

describe('requestProfile', () => {
  it('loads the profile with the token', async () => {
    const fetchMock = mockFetch(() => ({ body: PROFILE }))

    expect(await requestProfile('abc')).toEqual(PROFILE)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/profile')
    expect(init?.method).toBe('GET')
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer abc' })
  })

  it('saves changes as JSON, and returns the saved profile', async () => {
    const fetchMock = mockFetch(() => ({ body: CHANGES }))

    expect(await requestProfile('abc', CHANGES)).toEqual(CHANGES)
    const [, init] = fetchMock.mock.calls[0]
    expect(init?.method).toBe('PATCH')
    expect(bodyOf(init)).toEqual(CHANGES)
  })

  it('asks a guest to sign in, without asking the server', async () => {
    const fetchMock = mockFetch(() => ({ body: PROFILE }))

    await expect(requestProfile(undefined)).rejects.toThrow(
      'Sign in to access your profile.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("passes on the server's reason", async () => {
    mockFetch(() => ({ status: 400, body: { message: 'Too long' } }))

    await expect(requestProfile('abc', CHANGES)).rejects.toThrow('Too long')
  })

  it('says something useful when the server gives no reason', async () => {
    mockFetch(() => ({ status: 502, body: {} }))

    await expect(requestProfile('abc')).rejects.toThrow(
      'Could not access your profile.',
    )
  })
})
