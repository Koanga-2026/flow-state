// Pseudocode:
//   guest -> show the section locked, with a "sign in" message
//   signed in ->
//   load the session log (minus abandoned 0-minute sessions)
//   -> a loading message, or an error message with "Try again"
//   -> show saved sessions under their local start date (or the empty
//      message), a week of days with sessions at a time, with a
//      "Show earlier days" button while there are more
//   deleting a row -> DELETE it; the log refreshes itself afterwards
//   after deletion -> announce success and move focus to the history heading
import useAccessToken from '../hooks/useAccessToken'
import useSessions from '../hooks/useSessions'
import { useDeleteSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { sessionsByDay } from '../lib/history'
import EmptyHistory from './EmptyHistory'
import LoadError from './LoadError'
import LockedPanel from './LockedPanel'
import SessionRow from './SessionRow'
import { useRef, useState } from 'react'
import '../styles/guidance.css'

// Days that have sessions, shown at a time, so a long history isn't one wall
const DAYS_PER_PAGE = 7

interface Props {
  activeId?: number
  notify: Notify
}

function SessionHistory({ activeId, notify }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data, isPending, isError, refetch } = useSessions()
  const days = data && sessionsByDay(data, activeId)
  const deleteSession = useDeleteSession()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [shownDays, setShownDays] = useState(DAYS_PER_PAGE)

  async function handleDelete(id: number) {
    try {
      await deleteSession.mutateAsync(id)
      headingRef.current?.focus()
      notify('Session deleted.')
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  const isGuest = isReady && !isSignedIn
  const deletingId = deleteSession.isPending ? deleteSession.variables : null

  return (
    <section className="history" aria-labelledby="history-heading">
      <h1 id="history-heading" ref={headingRef} tabIndex={-1}>
        History
      </h1>
      <div role="status">
        {!isGuest && isPending && <p>Loading your sessions...</p>}
        {deletingId !== null && <p className="sr-only">Deleting session…</p>}
      </div>
      {!isGuest && isError && (
        <LoadError
          message="We couldn’t load your history just now."
          onRetry={() => void refetch()}
        />
      )}
      {isGuest ? (
        <LockedPanel
          title="Sign in to see your history"
          description="Every session you finish is saved to your account, ready to look back on."
        />
      ) : (
        <div id="history-list" className="history-days">
          {days?.length === 0 && <EmptyHistory />}
          {days?.slice(0, shownDays).map(({ date, sessions }) => (
            <div key={date.toDateString()}>
              <h2 className="history-day-heading">
                {date.toLocaleDateString([], { dateStyle: 'full' })}
              </h2>
              <div className="history-list">
                {sessions.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    isActive={session.id === activeId}
                    deletingId={deletingId}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          ))}
          {days && days.length > shownDays && (
            <button
              type="button"
              className="quiet history-more"
              onClick={() => setShownDays(shownDays + DAYS_PER_PAGE)}
            >
              Show earlier days
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export default SessionHistory
