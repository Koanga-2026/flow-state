import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockFetch } from '../helpers/mockFetch'

const PREVIEW = 'https://cdn.freesound.example/rain-hq.mp3'

// A fresh copy of the module each time, so its memory starts empty
async function loadFreesound() {
  vi.resetModules()
  return import('../../server/freesound')
}

beforeEach(() => {
  vi.stubEnv('FREESOUND_API_KEY', 'test-key')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('ambienceUrl', () => {
  it("asks Freesound for the theme's sound with the key, and returns its link", async () => {
    const fetchMock = mockFetch(() => ({
      body: { previews: { 'preview-hq-mp3': PREVIEW } },
    }))
    const { ambienceUrl, AMBIENCE_SOUNDS } = await loadFreesound()

    expect(await ambienceUrl('forest')).toBe(PREVIEW)
    const [url, init = {}] = fetchMock.mock.calls[0]
    expect(url).toContain(`/sounds/${AMBIENCE_SOUNDS.forest}/`)
    expect(init.headers).toEqual({ Authorization: 'Token test-key' })
  })

  it('only asks Freesound once per theme', async () => {
    const fetchMock = mockFetch(() => ({
      body: { previews: { 'preview-hq-mp3': PREVIEW } },
    }))
    const { ambienceUrl } = await loadFreesound()

    await ambienceUrl('ocean')
    await ambienceUrl('ocean')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fails without a key, without asking Freesound', async () => {
    vi.stubEnv('FREESOUND_API_KEY', '')
    const fetchMock = mockFetch(() => ({ body: {} }))
    const { ambienceUrl } = await loadFreesound()

    await expect(ambienceUrl('dusk')).rejects.toThrow(/FREESOUND_API_KEY/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fails when Freesound errors or sends no link', async () => {
    mockFetch(() => ({ status: 401, body: {} }))
    const { ambienceUrl } = await loadFreesound()
    await expect(ambienceUrl('dusk')).rejects.toThrow(/401/)

    mockFetch(() => ({ body: { previews: {} } }))
    await expect(ambienceUrl('dusk')).rejects.toThrow(/no preview/)
  })
})
