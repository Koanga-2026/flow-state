import { access, readFile, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deleteFile,
  isOwnFile,
  LOCAL_UPLOADS,
  saveFile,
  StorageUnavailableError,
} from '../../server/storage'

const USER = 'auth0|storage-test'
const MP3 = { extension: 'mp3', contentType: 'audio/mpeg' }
const JPG = { extension: 'jpg', contentType: 'image/jpeg' }
const SETTINGS = {
  R2_ACCOUNT_ID: 'account',
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'bucket',
  R2_PUBLIC_URL: 'https://pub.example/',
}

function useSettings(settings: Record<keyof typeof SETTINGS, string>) {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value)
}

const blank = Object.fromEntries(
  Object.keys(SETTINGS).map((name) => [name, '']),
) as typeof SETTINGS

beforeEach(() => useSettings(blank))
afterEach(() => vi.unstubAllEnvs())

describe('on your own computer', () => {
  it('keeps a file in ./uploads until it is deleted', async () => {
    const url = await saveFile(Buffer.from('la la'), MP3, USER)
    const path = join(LOCAL_UPLOADS, url.split('/files/')[1])

    expect(url).toMatch(/^http:\/\/localhost:\d+\/api\/v1\/uploads\/files\//)
    expect(await readFile(path, 'utf8')).toBe('la la')
    await deleteFile(url, USER)
    await expect(access(path)).rejects.toThrow()
    await rm(dirname(path), { recursive: true })
  })

  it('refuses in production, where the disk is wiped', async () => {
    vi.stubEnv('NODE_ENV', 'production')

    await expect(saveFile(Buffer.from('a'), MP3, USER)).rejects.toThrow(
      StorageUnavailableError,
    )
  })
})

describe('with R2', () => {
  function fakeR2(status = 200) {
    const requests: Request[] = []
    vi.stubGlobal('fetch', async (request: Request) => {
      requests.push(request)
      return new Response(null, { status })
    })
    return requests
  }

  beforeEach(() => useSettings(SETTINGS))

  it('sends a signed file and returns its public link', async () => {
    const requests = fakeR2()

    const url = await saveFile(Buffer.from('la la'), MP3, USER)

    const key = url.replace('https://pub.example/', '')
    expect(key).toMatch(/^uploads\/[0-9a-f]{32}\/[0-9a-f-]{36}\.mp3$/)
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(
      `https://account.r2.cloudflarestorage.com/bucket/${key}`,
    )
    expect(requests[0].headers.get('Content-Type')).toBe('audio/mpeg')
    expect(requests[0].headers.get('Authorization')).toContain(
      'Credential=key/',
    )
    expect(await requests[0].text()).toBe('la la')
    expect(url).not.toContain('storage-test')
  })

  it('throws when R2 refuses the file', async () => {
    fakeR2(403)

    await expect(saveFile(Buffer.from('a'), MP3, USER)).rejects.toThrow(
      'R2 replied 403',
    )
  })

  it("only counts the user's own files of the right kind", async () => {
    fakeR2()
    const song = await saveFile(Buffer.from('a'), MP3, USER)
    const picture = await saveFile(Buffer.from('a'), JPG, USER)

    expect(isOwnFile(song, 'music', USER)).toBe(true)
    expect(isOwnFile(picture, 'picture', USER)).toBe(true)
    expect(isOwnFile(song, 'picture', USER)).toBe(false)
    expect(isOwnFile(song, 'music', 'auth0|bob')).toBe(false)
    expect(isOwnFile('https://evil.example/a.mp3', 'music', USER)).toBe(false)
    const folder = song.slice(0, song.lastIndexOf('/'))
    expect(isOwnFile(`${folder}/../../focus.mp3`, 'music', USER)).toBe(false)
  })

  it("deletes the user's file, and nothing else", async () => {
    const requests = fakeR2()
    const url = await saveFile(Buffer.from('a'), MP3, USER)

    await deleteFile(url, 'auth0|bob')
    await deleteFile('https://pub.example/focus.mp3', USER)
    expect(requests).toHaveLength(1)
    await deleteFile(url, USER)
    expect(requests[1].method).toBe('DELETE')
  })
})
