import { useState } from 'react'
import type { SessionRecord } from '../../models/session'

interface Props {
  rows: SessionRecord[]
  activeId?: number
  onDelete: (id: number) => Promise<void>
}

export function SessionHistory({ rows, activeId, onDelete }: Props) {
  const [deleting, setDeleting] = useState<number | null>(null)
  const totalMinutes = Math.floor(
    rows.reduce((total, row) => total + row.total_focus_seconds, 0) / 60,
  )
  async function remove(id: number) {
    if (!confirm('Delete this session from your history?')) return
    setDeleting(id)
    try {
      await onDelete(id)
    } finally {
      setDeleting(null)
    }
  }
  return (
    <section className="history">
      <div className="history-heading">
        <div>
          <div className="eyebrow">SMALL STEPS ADD UP</div>
          <h2>Your recent moments.</h2>
        </div>
        <span id="total" className="history-total">
          {totalMinutes} minutes of focus
        </span>
      </div>
      <div id="history-list" className="history-list">
        {!rows.length && (
          <div className="empty">
            <span>◒</span>
            <div>
              Your first moment is waiting.
              <p>Completed sessions will find a home here.</p>
            </div>
          </div>
        )}
        {rows.map((row) => (
          <details className="history-row" key={row.id}>
            <summary>
              <span className="scene-dot">◒</span>
              <span className="row-main">
                {row.theme[0].toUpperCase() + row.theme.slice(1)} focus
                <small>
                  {new Date(row.started_at).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </small>
              </span>
              <span className="duration">
                {Math.floor(row.total_focus_seconds / 60)} min
              </span>
              <span className="status">
                {row.ended_at
                  ? 'Saved'
                  : activeId === row.id
                    ? 'In progress'
                    : 'Unfinished'}
              </span>
            </summary>
            <div className="row-details">
              <span>
                {row.focus_minutes} min focus / {row.break_minutes} min break ·{' '}
                {row.intervals_completed} completed interval
                {row.intervals_completed === 1 ? '' : 's'}
              </span>
              {activeId !== row.id && (
                <button
                  type="button"
                  className="delete"
                  disabled={deleting !== null}
                  onClick={() => void remove(row.id)}
                >
                  {deleting === row.id ? 'Deleting…' : 'Delete session'}
                </button>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
