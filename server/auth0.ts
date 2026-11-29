// Pseudocode:
//   checkJwt -> look for "Authorization: Bearer <token>" on the request
//            -> no token, or a fake/expired one -> 401
//            -> a real Auth0 token for our API -> put who it is on req.auth
//               and carry on to the route
//   userIdOf -> read the signed-in user's id (Auth0's "sub", e.g. google-oauth2|123)
//
// The domain and audience are the same values the client uses, so .env (and
// Render) only needs them once. They are not secret: they are in every token.

import { auth } from 'express-oauth2-jwt-bearer'
import type { Request } from 'express'

// Created on the first request, so importing this file never needs .env
let verifier: ReturnType<typeof auth> | undefined

export const checkJwt: ReturnType<typeof auth> = (req, res, next) => {
  verifier ??= auth({
    issuerBaseURL: `https://${process.env.VITE_AUTH0_DOMAIN}/`,
    audience: process.env.VITE_AUTH0_AUDIENCE,
    tokenSigningAlg: 'RS256',
  })
  return verifier(req, res, next)
}

// Only call this after checkJwt, which guarantees there is a user
export function userIdOf(req: Request): string {
  return req.auth!.payload.sub!
}
