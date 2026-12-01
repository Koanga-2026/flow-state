// Pseudocode:
//   share the signed-in user's profile between the header and profile page

import { useQuery } from '@tanstack/react-query'
import { requestProfile } from '../apis/profile'
import useAccessToken from './useAccessToken'

export const PROFILE_KEY = ['profile']

export default function useProfile() {
  const { getToken, isSignedIn, userId } = useAccessToken()
  return useQuery({
    queryKey: [...PROFILE_KEY, userId],
    queryFn: async () => requestProfile(await getToken()),
    enabled: isSignedIn && !!userId,
    staleTime: 60_000,
  })
}
