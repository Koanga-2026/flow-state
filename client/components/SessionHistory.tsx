import useAccessToken from '../hooks/useAccessToken'
import useSessions from '../hooks/useSessions'
import { useDeleteSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { wholeMinutes } from '../lib/format'
import { visibleSessions } from '../lib/history'
import EmptyHistory from './EmptyHistory'
import LockedPanel from './LockedPanel'
import SessionRow from './SessionRow'
import { useRef } from 'react'

interface Props {
  activeId?: number
  notify: Notify
}

// Pseudocode:
//   guest -> show the section locked, with a "sign in" message
//   signed in ->
//   load the session log (minus abandoned 0-minute sessions)
//   -> loading / error message while that happens, announced to screen readers
//   -> total the focus minutes
//   -> show each session as a row (or the empty message)
//   deleting a row -> announce it and DELETE it; the log refreshes itself
//   afterwards
//   after deletion -> announce success and move focus to the history heading
function SessionHistory({ activeId, notify }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data, isPending, isError } = useSessions()
  const sessions = data && visibleSessions(data, activeId)
  const deleteSession = useDeleteSession()
  const headingRef = useRef<HTMLHeadingElement>(null)

  async function handleDelete(id: number) {
    try {
      await deleteSession.mutateAsync(id)
      headingRef.current?.focus()
      notify('Session deleted.')
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  const totalSeconds = (sessions ?? []).reduce(
    (total, session) => total + session.total_focus_seconds,
    0,
  )
  const isGuest = isReady && !isSignedIn
  const deletingId = deleteSession.isPending ? deleteSession.variables : null

  return (
    <section className="history" aria-labelledby="history-heading">
      <div className="history-heading">
        <div>
          <h1 id="history-heading" ref={headingRef} tabIndex={-1}>
            Past flows
          </h1>
        </div>
        {isSignedIn && (
          <div className="history-summary">
            <span id="total" className="history-total">
              {wholeMinutes(totalSeconds)} minutes of focus
            </span>
            {/* The rhythm section is hidden while a session runs */}
            {!activeId && (
              <a href="#rhythm" className="history-link">
                See your rhythm
              </a>
            )}
          </div>
        )}
      </div>
      {/* Stays mounted, so screen readers announce each change reliably */}
      <div role="status">
        {!isGuest && isPending && <p>Loading your sessions...</p>}
        {isError && (
          <p>Session history unavailable. Check that the server is running.</p>
        )}
        {deletingId !== null && <p className="sr-only">Deleting session…</p>}
      </div>
      {isGuest ? (
        <LockedPanel
          title="Sign in to see your past flows"
          description="Your sessions are saved to your account, so you can pick up where you left off."
        />
      ) : (
        <div id="history-list" className="history-list">
          {sessions?.length === 0 && <EmptyHistory />}
          {sessions?.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              isActive={session.id === activeId}
              deletingId={deletingId}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default SessionHistory
