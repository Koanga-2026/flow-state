// Pseudocode:
//   useAddSession    -> POST a new session, with the user's token
//   useDeleteSession -> DELETE a session by id, with the user's token
//   useRateSession   -> PATCH a session's rating or reflection with the user's token
//   after any of them succeeds -> mark the session log stale so it reloads

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { SessionData, SessionUpdate } from '../../models/session'
import { addSession, deleteSession, updateSession } from '../apis/sessions'
import useAccessToken from './useAccessToken'
import { SESSIONS_KEY } from './useSessions'

// After any change, mark the session log as stale so it refetches

export function useAddSession() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async (data: SessionData) => addSession(data, await getToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

export function useDeleteSession() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async (id: number) => deleteSession(id, await getToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

export function useRateSession() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async ({
      id,
      ...feedback
    }: { id: number } & Pick<SessionUpdate, 'rating' | 'reflection'>) =>
      updateSession(id, feedback, await getToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}
