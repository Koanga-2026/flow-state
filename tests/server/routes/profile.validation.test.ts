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
import * as db from '../../../server/db/users'
import server from '../../../server/server'
import { signedInAs } from '../../helpers/fakeCheckJwt'

vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

const URL = '/api/v1/profile'
const ALICE = signedInAs('auth0|alice')
const VALID = { display_name: 'Alice Lee', picture_url: '' }

// Starts and ends like a JPEG, with as many bytes between as asked for
function jpegLink(bytes: number) {
  const middle = Buffer.alloc(bytes)
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    middle,
    Buffer.from([0xff, 0xd9]),
  ])
  return `data:image/jpeg;base64,${jpeg.toString('base64')}`
}

function save(body: object) {
  return request(server).patch(URL).set(ALICE).send(body)
}

beforeAll(async () => {
  await connection.migrate.latest()
})

beforeEach(async () => {
  await connection.seed.run()
})

afterAll(async () => {
  await connection.destroy()
})

describe('PATCH /api/v1/profile', () => {
  it('trims the name, and takes one of 80 characters', async () => {
    const res = await save({ ...VALID, display_name: ` ${'a'.repeat(80)} ` })

    expect(res.status).toBe(200)
    expect(res.body.display_name).toBe('a'.repeat(80))
  })

  it('treats a blank name as none', async () => {
    const res = await save({ ...VALID, display_name: '   ' })

    expect(res.body.display_name).toBeNull()
  })

  it.each([
    ['a name that is too long', { display_name: 'a'.repeat(81) }],
    ['a name that is not text', { display_name: 5 }],
    ['no name', { display_name: undefined }],
    ['a picture that is not text', { picture_url: 5 }],
    ['no picture', { picture_url: undefined }],
    ['a script link', { picture_url: 'javascript:alert(1)' }],
    ['a link with a password', { picture_url: 'https://me:pw@a.example/a' }],
    [
      'a very long link',
      { picture_url: `https://a.example/${'a'.repeat(2048)}` },
    ],
    ['another kind of file', { picture_url: 'data:text/html;base64,PGI+' }],
    ['a broken JPEG', { picture_url: 'data:image/jpeg;base64,/9j/====' }],
    ['a picture that is too big', { picture_url: jpegLink(46_000) }],
  ])('refuses %s, and changes nothing', async (_, change) => {
    const res = await save({ ...VALID, ...change })

    expect(res.status).toBe(400)
    const user = await connection('users').where({ id: 'auth0|alice' }).first()
    expect(user).toMatchObject({ display_name: 'Alice', picture_url: null })
  })

  it('takes a picture just under the limit', async () => {
    const picture_url = jpegLink(44_000)

    expect((await save({ ...VALID, picture_url })).body).toMatchObject({
      picture_url,
    })
  })

  it('refuses a request too big to read', async () => {
    const res = await save({ ...VALID, picture_url: jpegLink(60_000) })

    expect(res.status).toBe(413)
    expect(res.body.message).toBe('Request too large')
  })

  it('needs someone to be signed in', async () => {
    const res = await request(server).patch(URL).send(VALID)

    expect(res.status).toBe(401)
  })

  it("only ever changes the person's own profile", async () => {
    await save({ ...VALID, id: 'auth0|bob', user_id: 'auth0|bob' })

    const bob = await connection('users').where({ id: 'auth0|bob' }).first()
    expect(bob.display_name).toBe('Bob')
  })

  it('works for someone who has never saved anything', async () => {
    const res = await request(server)
      .patch(URL)
      .set(signedInAs('auth0|new'))
      .send(VALID)

    expect(res.status).toBe(200)
  })
})

describe('when the database fails', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('answers GET with a message', async () => {
    vi.spyOn(db, 'getProfile').mockRejectedValue(new Error('Down'))
    const res = await request(server).get(URL).set(ALICE)

    expect(res.status).toBe(500)
    expect(res.body.message).toBe('Could not load your profile')
  })

  it('answers PATCH with a message', async () => {
    vi.spyOn(db, 'saveProfile').mockRejectedValue(new Error('Down'))
    const res = await save(VALID)

    expect(res.status).toBe(500)
    expect(res.body.message).toBe('Could not save your profile')
  })
})
