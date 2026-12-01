// Pseudocode:
//   save and reload a custom profile, verifying other accounts are unaffected

import request from 'supertest'
import { afterAll, beforeAll, describe, it, vi } from 'vitest'
import { DEFAULT_PROFILE_PICTURE } from '../../../models/user'
import connection from '../../../server/db/connection'
import server from '../../../server/server'
import { signedInAs } from '../../helpers/fakeCheckJwt'

vi.mock('../../../server/auth0', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../server/auth0')>()),
  checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
}))

const URL = '/api/v1/profile'
const ALICE = signedInAs('auth0|alice')
const BOB = signedInAs('auth0|bob')

beforeAll(async () => {
  await connection.migrate.latest()
})

afterAll(async () => {
  await connection.destroy()
})

describe('Profile API', () => {
  it('saves and clears profile fields for the signed-in user only', async () => {
    const profile = {
      display_name: 'Alice Lee',
      picture_url: 'https://example.com/alice.jpg',
    }
    const empty = { display_name: null, picture_url: null }

    await request(server)
      .patch(URL)
      .set(ALICE)
      .send(profile)
      .expect(200, profile)
    await request(server).get(URL).set(ALICE).expect(200, profile)
    await request(server).get(URL).set(BOB).expect(200, empty)
    const withUpload = {
      ...profile,
      picture_url: 'data:image/jpeg;base64,/9j//9k=',
    }
    await request(server)
      .patch(URL)
      .set(ALICE)
      .send(withUpload)
      .expect(200, withUpload)
    await request(server).get(URL).set(ALICE).expect(200, withUpload)
    const withDefault = { ...profile, picture_url: DEFAULT_PROFILE_PICTURE }
    await request(server)
      .patch(URL)
      .set(ALICE)
      .send(withDefault)
      .expect(200, withDefault)
    await request(server).get(URL).set(ALICE).expect(200, withDefault)
    await request(server)
      .patch(URL)
      .set(ALICE)
      .send({ display_name: '', picture_url: '' })
      .expect(200, empty)
    await request(server).get(URL).set(ALICE).expect(200, empty)
  })

  it('rejects guests and invalid picture URLs', async () => {
    await request(server).get(URL).expect(401)
    await request(server)
      .patch(URL)
      .set(ALICE)
      .send({ display_name: 'Alice', picture_url: 'http://example.com/a.png' })
      .expect(400)
    await request(server)
      .patch(URL)
      .set(ALICE)
      .send({
        display_name: 'Alice',
        picture_url: 'data:image/jpeg;base64,bm90IGFuIG1hZ2U=',
      })
      .expect(400)
  })
})
