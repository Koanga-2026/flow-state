// Pseudocode:
//   whenever the session or the time changes
//     no session -> tab title "Flowstate — Room to focus"
//     session    -> tab title "<time left> · <phase> — Flowstate"

import { useEffect } from 'react'
import type { ActiveSession } from '../../models/activeSession'
import { formatTime } from '../lib/format'
import { getPhaseName } from '../lib/phaseCopy'
import { remainingSeconds } from '../lib/timer'

// Shows the countdown in the browser tab, e.g. "24:59 · Focus — Flowstate"
export default function useDocumentTitle(
  session: ActiveSession | null,
  now: number,
) {
  useEffect(() => {
    document.title = session
      ? `${formatTime(remainingSeconds(session, now))} · ${getPhaseName(session)} — Flowstate`
      : 'Flowstate — Room to focus'
  }, [session, now])
}
