import { describe, expect, it, vi } from 'vitest'
import { uploadFile } from '../../../client/apis/uploads'
import { mockFetch } from '../../helpers/mockFetch'

const SONG = new Blob(['la'])
const REPLY = { status: 201, body: { url: 'https://cdn.example/1.mp3' } }

describe('uploadFile', () => {
  it('sends the file with the token and returns its link', async () => {
    const fetchMock = mockFetch(() => REPLY)

    expect(await uploadFile('music', SONG, 'abc')).toBe(REPLY.body.url)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/uploads/music')
    expect(init?.body).toBe(SONG)
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer abc' })
  })

  it('tries once more when the connection drops', async () => {
    const fetchMock = mockFetch(() => REPLY)
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    expect(await uploadFile('music', SONG)).toBe(REPLY.body.url)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('says so in plain words when it drops again', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(uploadFile('picture', SONG)).rejects.toThrow(
      'Your picture could not be uploaded. Check your connection and try again.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("shows the server's own reason, without asking again", async () => {
    const fetchMock = mockFetch(() => ({
      status: 401,
      body: { message: 'Please sign in to do that' },
    }))

    await expect(uploadFile('music', SONG)).rejects.toThrow(
      'Please sign in to do that',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
