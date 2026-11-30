import useAccessToken from '../hooks/useAccessToken'
import useSessions from '../hooks/useSessions'
import { useDeleteSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { sessionsByDay } from '../lib/history'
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
//   -> loading / error message while that happens
//   -> show every saved flow under its local start date (or the empty message)
//   deleting a row -> DELETE it; the log refreshes itself afterwards
//   after deletion -> announce success and move focus to the history heading
function SessionHistory({ activeId, notify }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data, isPending, isError } = useSessions()
  const days = data && sessionsByDay(data, activeId)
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

  const isGuest = isReady && !isSignedIn
  const deletingId = deleteSession.isPending ? deleteSession.variables : null

  return (
    <section className="history" aria-labelledby="history-heading">
      <h1 id="history-heading" ref={headingRef} tabIndex={-1}>
        My Flow States
      </h1>
      <div id="history-list" className="history-days">
        {isPending && <p>Loading your sessions...</p>}
        {isError && (
          <p>Session history unavailable. Check that the server is running.</p>
        )}
        {days?.length === 0 && <EmptyHistory />}
        {days?.map(({ date, sessions }) => (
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
