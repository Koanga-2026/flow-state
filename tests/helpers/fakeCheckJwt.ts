// Pseudocode:
//   a stand-in for the real checkJwt, so server tests never talk to Auth0
//   -> no "Authorization: Bearer ..." header -> 401, like the real one
//   -> otherwise the token itself is the user id: "Bearer auth0|alice"
//      signs the request in as auth0|alice
//
// Use it in a test file with:
//   vi.mock('../../../server/auth0', async (importOriginal) => ({
//     ...(await importOriginal()),
//     checkJwt: (await import('../../helpers/fakeCheckJwt')).fakeCheckJwt,
//   }))

import type { RequestHandler } from 'express'

export const fakeCheckJwt: RequestHandler = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '')
  if (!token) {
    res.status(401).json({ message: 'Please sign in to do that' })
    return
  }
  req.auth = { payload: { sub: token }, header: { alg: 'none' }, token }
  next()
}

// Headers for supertest's .set(), signing a request in as that user
export function signedInAs(userId: string) {
  return { Authorization: `Bearer ${userId}` }
}
