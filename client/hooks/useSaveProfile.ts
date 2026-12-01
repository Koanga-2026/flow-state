// Pseudocode:
//   save profile edits and update the cached profile for the same account

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { requestProfile } from '../apis/profile'
import useAccessToken from './useAccessToken'
import { PROFILE_KEY } from './useProfile'

export default function useSaveProfile() {
  const { getToken, userId } = useAccessToken()
  const queryClient = useQueryClient()
  const queryKey = [...PROFILE_KEY, userId]

  return useMutation({
    mutationFn: async (changes: {
      display_name: string
      picture_url: string
    }) => requestProfile(await getToken(), changes),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKey, profile)
    },
  })
}
