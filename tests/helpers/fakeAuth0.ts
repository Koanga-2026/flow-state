// Pseudocode:
//   a stand-in for @auth0/auth0-react, so tests never talk to Auth0
//   -> starts as a signed-out guest with Auth0 finished loading
//   -> signIn(token, userId) signs in as that user, so requests carry that
//      token
//   -> resetAuth puts it back to a guest between tests
//
// Use it in a test file with:
//   vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

import { vi } from 'vitest'

export const fakeAuth = {
  isLoading: false,
  isAuthenticated: false,
  user: undefined as { sub: string } | undefined,
  getAccessTokenSilently: vi.fn(async () => 'test-token'),
  loginWithRedirect: vi.fn(async () => {}),
  logout: vi.fn(async () => {}),
}

export function useAuth0() {
  return fakeAuth
}

export function signIn(token = 'test-token', userId = 'auth0|alice') {
  fakeAuth.isAuthenticated = true
  fakeAuth.user = { sub: userId }
  fakeAuth.getAccessTokenSilently.mockResolvedValue(token)
}

export function resetAuth() {
  fakeAuth.isLoading = false
  fakeAuth.isAuthenticated = false
  fakeAuth.user = undefined
  fakeAuth.getAccessTokenSilently.mockReset()
  fakeAuth.loginWithRedirect.mockClear()
  fakeAuth.logout.mockClear()
}
