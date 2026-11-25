// Pseudocode:
//   render a collapsible row for one session
//   summary  -> theme, start time, focus minutes, status
//               (Saved / In progress / Unfinished)
//   details  -> focus and break lengths, completed intervals
//            -> a delete button, unless this is the running session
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

function getStatus(session: Session, isActive: boolean) {
  if (session.ended_at) return 'Saved'
  return isActive ? 'In progress' : 'Unfinished'
}

// One session in the log. Click it to open the details and delete button.
function SessionRow({ session, isActive, deletingId, onDelete }: Props) {
  function handleDeleteClick() {
    if (!window.confirm('Delete this session from your history?')) return
    onDelete(session.id)
  }

  return (
    <details className="history-row">
      <summary>
        <span className="scene-dot">◒</span>
        <span className="row-main">
          {capitalise(session.theme)} focus
          <small>{formatStartedAt(session.started_at)}</small>
        </span>
        <span className="duration">
          {wholeMinutes(session.total_focus_seconds)} min
        </span>
        <span className="status">{getStatus(session, isActive)}</span>
      </summary>
      <div className="row-details">
        <span>
          {session.focus_minutes} min focus / {session.break_minutes} min break
          · {pluraliseIntervals(session.intervals_completed)}
        </span>
        {/* The running session cannot be deleted from under the timer */}
        {!isActive && (
          <button
            type="button"
            className="delete"
            disabled={deletingId !== null}
            onClick={handleDeleteClick}
          >
            {deletingId === session.id ? 'Deleting…' : 'Delete session'}
          </button>
        )}
      </div>
    </details>
  )
}

export default SessionRow
