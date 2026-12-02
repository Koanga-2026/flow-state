// Pseudocode:
//   render a static row for one session
//   show the flow's name and picture (or the theme's), how it felt if it was
//               rated, start time (the day heading above has the date), logged focus, planned break, intervals,
//               status (In progress / Unfinished for open sessions)
//   beside the row -> a labelled delete icon, unless this session is active
//   clicking delete -> ask "are you sure?" -> if yes call onDelete(id)
//   while any row is deleting -> disable delete buttons,
//                                show "Deleting…" on that row

import type { Session } from '../../models/session'
import {
  formatShortLength,
  formatStartedAt,
  formatStartTime,
  pluraliseIntervals,
} from '../lib/format'
import { sessionName } from '../lib/history'
import { ratingWord } from '../lib/ratings'
import { thumbnailImage } from '../lib/sceneImage'
import '../styles/ratings.css'

interface Props {
  session: Session
  isActive: boolean
  deletingId: number | null
  onDelete: (id: number) => void
}

function SessionRow({ session, isActive, deletingId, onDelete }: Props) {
  const name = sessionName(session)

  function handleDeleteClick() {
    if (!window.confirm('Delete this session from your history?')) return
    onDelete(session.id)
  }

  return (
    <div className="history-row">
      <div className="history-row-content">
        <span
          className="history-thumbnail theme-thumbnail"
          data-scene={session.theme}
          style={thumbnailImage(session.image_url)}
          aria-hidden="true"
        />
        <span className="row-main">
          {name}{' '}
          {session.rating !== null && (
            <span className="row-rating">
              - {ratingWord(session.rating).toLowerCase()}
            </span>
          )}
          <small>{formatStartTime(session.started_at)}</small>
          {session.reflection && (
            <span className="row-reflection">{session.reflection}</span>
          )}
        </span>
        <span className="duration">
          <span>{formatShortLength(session.total_focus_seconds)} focus</span>
          <span>
            <span aria-hidden="true">· </span>
            {formatShortLength(session.break_minutes * 60)} planned break
          </span>
          <span>
            <span aria-hidden="true">· </span>
            {pluraliseIntervals(session.intervals_completed)}
          </span>
        </span>
        {!session.ended_at && (
          <span className="status">
            {isActive ? 'In progress' : 'Unfinished'}
          </span>
        )}
      </div>
      {!isActive && (
        <button
          type="button"
          className="delete"
          disabled={deletingId !== null}
          aria-label={
            deletingId === session.id
              ? 'Deleting…'
              : `Delete ${name} session from ${formatStartedAt(session.started_at)}`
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
