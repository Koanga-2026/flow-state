// Pseudocode:
//   render a collapsible row for one session
//   summary  -> theme thumbnail, start time, focus minutes, status
//               (In progress / Unfinished for open sessions)
//   details  -> focus and break lengths, completed intervals
//   beside the closed row -> a labelled delete icon, unless this session is active
//   clicking delete -> ask "are you sure?" -> if yes call onDelete(id)
//   while any row is deleting -> disable delete buttons,
//                                show "Deleting…" on that row

import type { Session } from '../../models/session'
import {
  capitalise,
  formatStartedAt,
  pluraliseIntervals,
  wholeMinutes,
} from '../lib/format'

interface Props {
  session: Session
  isActive: boolean
  deletingId: number | null
  onDelete: (id: number) => void
}

// One session in the log; delete remains available without expanding details.
function SessionRow({ session, isActive, deletingId, onDelete }: Props) {
  function handleDeleteClick() {
    if (!window.confirm('Delete this session from your history?')) return
    onDelete(session.id)
  }

  return (
    <div className="history-row">
      <details>
        <summary>
          <span
            className="history-thumbnail"
            data-scene={session.theme}
            aria-hidden="true"
          />
          <span className="row-main">
            {capitalise(session.theme)} focus
            <small>{formatStartedAt(session.started_at)}</small>
          </span>
          <span className="duration">
            {wholeMinutes(session.total_focus_seconds)} min
          </span>
          {!session.ended_at && (
            <span className="status">
              {isActive ? 'In progress' : 'Unfinished'}
            </span>
          )}
        </summary>
        <div className="row-details">
          <span>
            {session.focus_minutes} min focus / {session.break_minutes} min
            break · {pluraliseIntervals(session.intervals_completed)}
          </span>
        </div>
      </details>
      {/* Keep this outside summary so delete and expand are separate keyboard actions. */}
      {!isActive && (
        <button
          type="button"
          className="delete"
          disabled={deletingId !== null}
          aria-label={
            deletingId === session.id
              ? 'Deleting…'
              : `Delete ${capitalise(session.theme)} focus session from ${formatStartedAt(session.started_at)}`
          }
          onClick={handleDeleteClick}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7" />
          </svg>
          <span className="sr-only">
            {deletingId === session.id ? 'Deleting…' : 'Delete session'}
          </span>
        </button>
      )}
    </div>
  )
}

export default SessionRow
