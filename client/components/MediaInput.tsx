// Pseudocode:
//   an optional file for a flow: its own picture or music
//   say what it uses now: the theme's, the saved file, or the one just chosen
//   choose -> music that is too big, or not music -> say so, keep what was there
//          -> otherwise call onChange with the file
//   remove -> call onChange with null, so the flow uses the theme's again
//   nothing is uploaded until the flow is saved

import { useId, useState } from 'react'
import type { ChangeEvent } from 'react'
import { MAX_UPLOAD_BYTES } from '../../models/upload'
import type { UploadKind } from '../../models/upload'

interface Props {
  kind: UploadKind
  label: string
  file?: File | null // undefined -> unchanged, null -> removed
  hasSaved: boolean
  isDisabled: boolean
  onChange: (file: File | null) => void
}

const ACCEPTED: Record<UploadKind, string> = {
  picture: 'image/*',
  music: '.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav',
}

// Pictures are made smaller before they are sent, so only music has a limit
function problemWith(file: File, kind: UploadKind): string {
  if (kind === 'picture') {
    return file.type.startsWith('image/') ? '' : 'Please choose a picture.'
  }
  if (!/\.(mp3|m4a|wav)$/i.test(file.name)) {
    return 'Please choose an MP3, M4A or WAV file.'
  }
  return file.size > MAX_UPLOAD_BYTES.music
    ? 'That file is over 20 MB. Please choose a smaller one.'
    : ''
}

function MediaInput({
  kind,
  label,
  file,
  hasSaved,
  isDisabled,
  onChange,
}: Props) {
  const id = useId()
  const [problem, setProblem] = useState('')
  const isOwn = file ? true : file === undefined && hasSaved
  const current = file ? file.name : isOwn ? `Your ${kind}` : "The theme's"

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0]
    // So choosing the same file again still counts as a change
    event.target.value = ''
    if (!chosen) return
    const found = problemWith(chosen, kind)
    setProblem(found)
    if (!found) onChange(chosen)
  }

  function handleRemove() {
    setProblem('')
    onChange(null)
  }

  return (
    <div
      className="media-input"
      role="group"
      aria-label={label}
      aria-describedby={`${id}-name`}
    >
      <span className="media-label">{label}</span>
      <div className="number-input">
        <span className="media-name" id={`${id}-name`}>
          {current}
        </span>
        {isOwn && (
          <button
            type="button"
            className="media-remove"
            disabled={isDisabled}
            aria-label={`Remove ${kind}`}
            onClick={handleRemove}
          >
            Remove
          </button>
        )}
        <label className="media-choose">
          <input
            type="file"
            accept={ACCEPTED[kind]}
            disabled={isDisabled}
            aria-label={`Choose ${kind}`}
            aria-describedby={problem ? `${id}-problem` : undefined}
            onChange={handleFileChange}
          />
          Choose
        </label>
      </div>
      <p
        className="media-error"
        id={`${id}-problem`}
        role="alert"
        hidden={!problem}
      >
        {problem}
      </p>
    </div>
  )
}

export default MediaInput
