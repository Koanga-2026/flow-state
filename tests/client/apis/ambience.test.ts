import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAmbienceUrl } from '../../../client/apis/ambience'
import { mockFetch } from '../../helpers/mockFetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getAmbienceUrl', () => {
  it("asks our server for the theme's sound link", async () => {
    const fetchMock = mockFetch(() => ({ body: { url: 'https/waves.mp3' } }))

    expect(await getAmbienceUrl('ocean')).toBe('https/waves.mp3')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/ambience/ocean')
  })

  it('throws with the status when the server cannot help', async () => {
    mockFetch(() => ({ status: 503, body: {} }))

    await expect(getAmbienceUrl('dusk')).rejects.toMatchObject({ status: 503 })
  })
})
