import request from 'supertest'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import connection from '../../../server/db/connection'
import * as flows from '../../../server/db/flows'
import server from '../../../server/server'
import { deleteFile } from '../../../server/storage'
import { signedInAs } from '../../helpers/fakeCheckJwt'

vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))
// Real storage is tested on its own. Here alice owns "https://mine/..."
vi.mock('../../../server/storage', () => ({
  LOCAL_UPLOADS: 'uploads',
  StorageUnavailableError: class extends Error {},
  saveFile: vi.fn(),
  isOwnFile: (url: string, kind: string, userId: string) =>
    userId === 'auth0|alice' && url.startsWith(`https://mine/${kind}`),
  deleteFile: vi.fn(),
}))

const ALICE = signedInAs('auth0|alice')
const BOB = signedInAs('auth0|bob')
const SONG = 'https://mine/music/1.mp3'

function remove(body: object, user = ALICE) {
  return request(server).delete('/api/v1/uploads').set(user).send(body)
}

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  vi.mocked(deleteFile).mockReset().mockResolvedValue()
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

describe('DELETE /api/v1/uploads', () => {
  it.each([SONG, 'https://mine/picture/1.jpg'])(
    'deletes %s, which no flow uses',
    async (url) => {
      const res = await remove({ url })

      expect(res.status).toBe(204)
      expect(deleteFile).toHaveBeenCalledWith(url, 'auth0|alice')
    },
  )

  it('keeps a file that one of their flows uses', async () => {
    await connection('flows').where({ id: 1 }).update({ audio_url: SONG })
    const res = await remove({ url: SONG })

    expect(res.status).toBe(409)
    expect(deleteFile).not.toHaveBeenCalled()
  })

  it.each([
    ["someone else's file", { url: SONG }, BOB],
    ['a file from elsewhere', { url: 'https://a.example/1.mp3' }, ALICE],
    ['no file', {}, ALICE],
    ['something that is not a link', { url: 5 }, ALICE],
  ])('answers 404 for %s', async (_, body, user) => {
    const res = await remove(body, user)

    expect(res.status).toBe(404)
    expect(deleteFile).not.toHaveBeenCalled()
  })

  it('needs someone to be signed in', async () => {
    const res = await request(server)
      .delete('/api/v1/uploads')
      .send({ url: SONG })

    expect(res.status).toBe(401)
    expect(deleteFile).not.toHaveBeenCalled()
  })

  it.each([
    [
      'storage',
      () => vi.mocked(deleteFile).mockRejectedValue(new Error('Down')),
    ],
    [
      'the database',
      () => vi.spyOn(flows, 'isFileInUse').mockRejectedValue(new Error('Down')),
    ],
  ])('answers 500 when %s fails', async (_, fail) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fail()
    const res = await remove({ url: SONG })

    expect(res.status).toBe(500)
    expect(res.body.message).toBe('Could not delete your file')
  })
})
