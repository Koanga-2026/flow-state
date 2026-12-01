// Pseudocode:
//   guests have no flows, so only fetch once Auth0 says someone is signed in
//   -> fetch their flows with their token, cached under ['flows', their id]
//      (a new key per person, so nobody sees the last person's flows)

import { useQuery } from '@tanstack/react-query'
import { getFlows } from '../apis/flows'
import useAccessToken from './useAccessToken'

// Invalidating this prefix refreshes the flows for whoever is signed in
export const FLOWS_KEY = ['flows']

export default function useFlows() {
  const { getToken, isSignedIn, userId } = useAccessToken()
  return useQuery({
    queryKey: [...FLOWS_KEY, userId],
    queryFn: async () => getFlows(await getToken()),
    enabled: isSignedIn,
  })
}
