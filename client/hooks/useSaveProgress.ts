import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef } from 'react'
import {
  GUEST_SESSION_ID,
  type ActiveSession,
} from '../../models/activeSession'
import { updateSession } from '../apis/sessions'
import { toProgressUpdate } from '../lib/timer'
import useAccessToken from './useAccessToken'
import { SESSIONS_KEY } from './useSessions'

// Pseudocode:
//   a guest's session -> nothing to save, it only lives in the browser
//   wait for the previous save to finish (even if it failed)
//   -> PATCH this session's intervals, focus seconds (and end time),
//      with the user's token
//   -> refresh the session log
//
// Saves run one at a time so a slow "pause" save can never land after,
// and overwrite, a later "interval complete" save.
export default function useSaveProgress() {
  const queryClient = useQueryClient()
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const { getToken } = useAccessToken()

  return useCallback(
    (session: ActiveSession, isFinished = false): Promise<void> => {
      if (session.id === GUEST_SESSION_ID) return Promise.resolve()
      const save = queue.current
        .catch(() => {})
        .then(async () =>
          updateSession(
            session.id,
            toProgressUpdate(session, isFinished),
            await getToken(),
          ),
        )
        .then(() => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }))
      queue.current = save
      return save
    },
    [queryClient, getToken],
  )
}
