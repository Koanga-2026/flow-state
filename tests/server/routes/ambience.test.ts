import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import server from '../../../server/server'
import { ambienceUrl } from '../../../server/freesound'

vi.mock('../../../server/freesound', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/freesound')>()),
  ambienceUrl: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(ambienceUrl).mockReset()
})

describe('GET /api/v1/ambience/:theme', () => {
  it('responds with the streaming link for a nature theme', async () => {
    vi.mocked(ambienceUrl).mockResolvedValue('https://cdn.example/waves.mp3')

    const res = await request(server).get('/api/v1/ambience/ocean')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ url: 'https://cdn.example/waves.mp3' })
    expect(ambienceUrl).toHaveBeenCalledWith('ocean')
  })

  it('returns 404 for lofi and unknown themes', async () => {
    for (const theme of ['lofi', 'space']) {
      const res = await request(server).get(`/api/v1/ambience/${theme}`)
      expect(res.status).toBe(404)
    }
    expect(ambienceUrl).not.toHaveBeenCalled()
  })

  it('returns 503 when Freesound cannot be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(ambienceUrl).mockRejectedValue(new Error('Freesound replied 500'))

    const res = await request(server).get('/api/v1/ambience/forest')

    expect(res.status).toBe(503)
    expect(res.body.message).toMatch(/unavailable/)
  })
})
