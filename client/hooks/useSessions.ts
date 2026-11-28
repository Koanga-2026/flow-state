// Pseudocode:
//   guests have no session log, so only fetch once Auth0 says someone is
//   signed in
//   -> fetch the log with their token, cached under ['sessions', their id]
//      (a new key per person, so nobody sees the last person's log)
//   -> React Query caches it, and refetches when a mutation marks it stale
//   -> components get { data, isPending, isError } back

import { useQuery } from '@tanstack/react-query'
import { getSessions } from '../apis/sessions'
import useAccessToken from './useAccessToken'

// Invalidating this prefix refreshes the log for whoever is signed in
export const SESSIONS_KEY = ['sessions']

// The session log, cached and shared by every component that needs it
export default function useSessions() {
  const { getToken, isSignedIn, userId } = useAccessToken()
  return useQuery({
    queryKey: [...SESSIONS_KEY, userId],
    queryFn: async () => getSessions(await getToken()),
    enabled: isSignedIn,
  })
}
