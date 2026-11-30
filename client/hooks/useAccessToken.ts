// Pseudocode:
//   ask Auth0 whether someone is signed in
//   getToken   -> signed in: get their access token (Auth0 caches and
//                 refreshes it)
//              -> guest: nothing, so the request goes without a token
//   isReady    -> false while Auth0 is still checking, on page load, whether
//                 someone is signed in
//   isSignedIn -> true once Auth0 knows there is a signed-in user
//   userId     -> who is signed in (Auth0's "sub"), so cached data from one
//                 person is never shown to the next

import { useAuth0 } from '@auth0/auth0-react'
import { useCallback } from 'react'

export default function useAccessToken() {
  const { isLoading, isAuthenticated, user, getAccessTokenSilently } =
    useAuth0()

  const getToken = useCallback(
    async (): Promise<string | undefined> =>
      isAuthenticated ? getAccessTokenSilently() : undefined,
    [isAuthenticated, getAccessTokenSilently],
  )

  return {
    getToken,
    isReady: !isLoading,
    isSignedIn: !isLoading && isAuthenticated,
    userId: user?.sub,
  }
}
