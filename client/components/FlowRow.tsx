// Pseudocode:
//   render one saved flow: theme picture, name, theme and lengths
//   (its own picture, if it has one; "your music" if it has its own)
//   beside it -> Use, Edit and Delete buttons that say which flow they are for
//   clicking use -> start this flow's session
//   clicking delete -> ask "are you sure?" -> if yes call onDelete(id)
//   while a session is starting, or any row is deleting -> disable the buttons

import type { Flow } from '../../models/flow'
import { capitalise } from '../lib/format'
import { sceneImage } from '../lib/sceneImage'

interface Props {
  flow: Flow
  isDisabled: boolean
  deletingId: number | null
  onUse: (flow: Flow) => void
  onEdit: (flow: Flow) => void
  onDelete: (id: number) => void
}

function FlowRow({
  flow,
  isDisabled,
  deletingId,
  onUse,
  onEdit,
  onDelete,
}: Props) {
  const isLocked = isDisabled || deletingId !== null

  function handleDeleteClick() {
    const question = `Delete ${flow.name}? Your past sessions stay in History.`
    if (!window.confirm(question)) return
    onDelete(flow.id)
  }

  return (
    <li className="history-row">
      <div className="history-row-content">
        <span
          className="history-thumbnail theme-thumbnail"
          data-scene={flow.theme}
          style={sceneImage(flow.image_url)}
          aria-hidden="true"
        />
        <span className="row-main">
          {flow.name}
          <small>
            {capitalise(flow.theme)} · {flow.focus_minutes} min focus ·{' '}
            {flow.break_minutes} min break
            {flow.audio_url && ' · your music'}
          </small>
        </span>
      </div>
      <div className="flow-actions">
        <button
          type="button"
          className="quiet"
          disabled={isLocked}
          aria-label={`Use ${flow.name}`}
          onClick={() => onUse(flow)}
        >
          Use
        </button>
        <button
          type="button"
          className="flow-edit"
          disabled={isLocked}
          aria-label={`Edit ${flow.name}`}
          onClick={() => onEdit(flow)}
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
            <path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4" />
          </svg>
        </button>
        <button
          type="button"
          className="delete"
          disabled={isLocked}
          aria-label={
            deletingId === flow.id ? 'Deleting…' : `Delete ${flow.name}`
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
        </button>
      </div>
    </li>
  )
}

export default FlowRow
