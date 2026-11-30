import useSessions from '../hooks/useSessions'
import { useDeleteSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { visibleSessions } from '../lib/history'
import EmptyHistory from './EmptyHistory'
import SessionRow from './SessionRow'
import { useRef } from 'react'

interface Props {
  activeId?: number
  notify: Notify
}

// Pseudocode:
//   load the session log (minus abandoned 0-minute sessions)
//   -> loading / error message while that happens
//   -> show each session as a row (or the empty message)
//   deleting a row -> DELETE it; the log refreshes itself afterwards
//   after deletion -> announce success and move focus to the history heading
function SessionHistory({ activeId, notify }: Props) {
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

  const deletingId = deleteSession.isPending ? deleteSession.variables : null

  return (
    <section className="history" aria-labelledby="history-heading">
      <h1 id="history-heading" ref={headingRef} tabIndex={-1}>
        My Flow States
      </h1>
      <div id="history-list" className="history-list">
        {isPending && <p>Loading your sessions...</p>}
        {isError && (
          <p>Session history unavailable. Check that the server is running.</p>
        )}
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
    </section>
  )
}

export default SessionHistory
