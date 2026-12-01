import { createServer } from 'node:http'
import { connect } from 'node:net'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_UPLOADS_PER_HOUR } from '../../../server/routes/uploads'
import server from '../../../server/server'
import { saveFile, StorageUnavailableError } from '../../../server/storage'
import { signedInAs } from '../../helpers/fakeCheckJwt'

vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))
vi.mock('../../../server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/storage')>()),
  saveFile: vi.fn(),
}))

const ALICE = signedInAs('auth0|alice')
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64)])
const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(64),
])

function upload(kind: string, bytes: Buffer, user = ALICE) {
  return request(server)
    .post(`/api/v1/uploads/${kind}`)
    .set(user)
    .set('Content-Type', 'application/octet-stream')
    .send(bytes)
}

beforeEach(() => {
  vi.mocked(saveFile).mockReset().mockResolvedValue('https://cdn.example/1')
})

describe('POST /api/v1/uploads/:kind', () => {
  it.each([
    ['music', MP3, 'audio/mpeg'],
    ['picture', JPEG, 'image/jpeg'],
  ])('stores %s and responds with its link', async (kind, bytes, type) => {
    const res = await upload(kind, bytes)

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ url: 'https://cdn.example/1' })
    expect(saveFile).toHaveBeenCalledWith(
      bytes,
      expect.objectContaining({ contentType: type }),
      'auth0|alice',
    )
  })

  it('needs someone to be signed in', async () => {
    const res = await request(server).post('/api/v1/uploads/music').send(MP3)

    expect(res.status).toBe(401)
    expect(saveFile).not.toHaveBeenCalled()
  })

  it.each([
    ['music', JPEG, 'Please choose an MP3, M4A or WAV file'],
    ['picture', MP3, 'Please choose a picture'],
    ['picture', Buffer.alloc(0), 'Please choose a picture'],
  ])('returns 400 for the wrong file as %s', async (kind, bytes, message) => {
    const res = await upload(kind, bytes)

    expect(res.status).toBe(400)
    expect(res.body.message).toBe(message)
  })

  it('returns 404 for an unknown kind', async () => {
    expect((await upload('video', MP3)).status).toBe(404)
  })

  it('returns 413 for a file that is too big', async () => {
    const res = await upload('picture', Buffer.alloc(5 * 1024 * 1024 + 1))

    expect(res.status).toBe(413)
    expect(saveFile).not.toHaveBeenCalled()
  })

  it('returns 503 when storage is not set up, and 500 when it fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(saveFile).mockRejectedValueOnce(new StorageUnavailableError())
    expect((await upload('music', MP3)).status).toBe(503)

    vi.mocked(saveFile).mockRejectedValueOnce(new Error('R2 replied 500'))
    expect((await upload('music', MP3)).status).toBe(500)
  })

  it('limits uploads per person, per hour', async () => {
    const busy = signedInAs('auth0|busy')
    for (let count = 0; count < MAX_UPLOADS_PER_HOUR; count++) {
      expect((await upload('music', MP3, busy)).status).toBe(201)
    }

    expect((await upload('music', MP3, busy)).status).toBe(429)
    expect((await upload('music', MP3)).status).toBe(201)
  })
})

describe('a refused upload', () => {
  // Answering while the file is still arriving makes proxies and browsers
  // drop the connection, so the person never sees the message
  it.each([
    ['not signed in', 'music', '', '401'],
    [
      'an unknown kind',
      'video',
      'Authorization: Bearer auth0|alice\r\n',
      '404',
    ],
  ])('is read to the end first: %s', async (_, kind, header, status) => {
    const listener = createServer(server).listen(0)
    const { port } = listener.address() as AddressInfo
    const socket = connect(port, '127.0.0.1')
    let reply = ''
    socket.on('data', (data) => (reply += data))

    socket.write(
      `POST /api/v1/uploads/${kind} HTTP/1.1\r\nHost: test\r\n${header}` +
        'Content-Type: application/octet-stream\r\nContent-Length: 20\r\n\r\n' +
        '0123456789',
    )
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(reply).toBe('')

    socket.write('0123456789')
    await vi.waitFor(() => expect(reply).toContain(`HTTP/1.1 ${status}`))
    socket.destroy()
    listener.close()
  })
})
