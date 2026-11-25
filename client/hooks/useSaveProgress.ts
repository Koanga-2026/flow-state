import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef } from 'react'
import type { ActiveSession } from '../../models/activeSession'
import { updateSession } from '../apis/sessions'
import { toProgressUpdate } from '../lib/timer'
import { SESSIONS_KEY } from './useSessions'

// Pseudocode:
//   wait for the previous save to finish (even if it failed)
//   -> PATCH this session's intervals, focus seconds (and end time)
//   -> refresh the session log
//
// Saves run one at a time so a slow "pause" save can never land after,
// and overwrite, a later "interval complete" save.
export default function useSaveProgress() {
  const queryClient = useQueryClient()
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  return useCallback(
    (session: ActiveSession, isFinished = false): Promise<void> => {
      const save = queue.current
        .catch(() => {})
        .then(() =>
          updateSession(session.id, toProgressUpdate(session, isFinished)),
        )
        .then(() => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }))
      queue.current = save
      return save
    },
    [queryClient],
  )
}
