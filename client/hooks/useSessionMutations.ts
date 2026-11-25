import { useMutation, useQueryClient } from '@tanstack/react-query'
import { addSession, deleteSession } from '../apis/sessions'
import { SESSIONS_KEY } from './useSessions'

// After any change, mark the session log as stale so it refetches

export function useAddSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: addSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}

export function useDeleteSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
  })
}
