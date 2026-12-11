// Pseudocode:
//   start from the flow being edited, or from lofi 25 / 5 for a new one
//   keep the lengths as typed text (so the inputs can be empty while editing)
//   put the cursor in the name box when the form opens
//   picture and music boxes are optional: choose a file, or go back to the
//   theme's own
//   presets fill in both lengths at once
//   on submit -> a blank name asks for one
//             -> otherwise call onSave with the trimmed name, numbers and
//                any new or removed files (undefined means no change)
//   while saving -> disable everything
//   a failed save -> show why beside the Save button

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_FLOW_NAME_LENGTH } from '../../models/flow'
import type { Flow } from '../../models/flow'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES } from '../../models/session'
import type { Theme } from '../../models/session'
import type { FlowDraft } from '../hooks/useFlowMutations'
import LengthInput from './LengthInput'
import MediaInput from './MediaInput'
import PresetPicker from './PresetPicker'
import ThemePicker from './ThemePicker'

interface Props {
  flow?: Flow
  isSaving: boolean
  error?: string | null
  onSave: (draft: FlowDraft) => void
  onCancel: () => void
}

function FlowForm({ flow, isSaving, error, onSave, onCancel }: Props) {
  const [name, setName] = useState(flow?.name ?? '')
  const [theme, setTheme] = useState<Theme>(flow?.theme ?? 'lofi')
  const [focus, setFocus] = useState(String(flow?.focus_minutes ?? 25))
  const [rest, setRest] = useState(String(flow?.break_minutes ?? 5))
  const [picture, setPicture] = useState<File | null>()
  const [music, setMusic] = useState<File | null>()
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => nameRef.current?.focus(), [])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // "required" lets spaces through, so ask again here
    if (!name.trim()) {
      setName('')
      nameRef.current?.focus()
      return
    }
    onSave({
      data: {
        name: name.trim(),
        focus_minutes: Number(focus),
        break_minutes: Number(rest),
        theme,
      },
      picture,
      music,
    })
  }

  function handlePresetPick(presetFocus: number, presetRest: number) {
    setFocus(String(presetFocus))
    setRest(String(presetRest))
  }

  return (
    <form className="setup flow-form" onSubmit={handleSubmit}>
      <label>
        Name
        <div className="number-input flow-name">
          <input
            ref={nameRef}
            type="text"
            maxLength={MAX_FLOW_NAME_LENGTH}
            required
            autoComplete="off"
            placeholder="Morning writing"
            disabled={isSaving}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
      </label>
      <ThemePicker theme={theme} isDisabled={isSaving} onChange={setTheme} />
      <div className="duration-fields media-fields">
        <MediaInput
          kind="picture"
          label="Picture"
          file={picture}
          hasSaved={!!flow?.image_url}
          isDisabled={isSaving}
          onChange={setPicture}
        />
        <MediaInput
          kind="music"
          label="Music"
          file={music}
          hasSaved={!!flow?.audio_url}
          isDisabled={isSaving}
          onChange={setMusic}
        />
      </div>
      <p className="media-note">
        Music loops until your focus time ends: MP3, M4A or WAV, up to 20 MB.
        Please use files you have the rights to.
      </p>
      <PresetPicker
        focus={Number(focus)}
        rest={Number(rest)}
        isDisabled={isSaving}
        onPick={handlePresetPick}
      />
      <div className="duration-fields">
        <LengthInput
          id="flow-focus"
          label="Focus time"
          max={MAX_FOCUS_MINUTES}
          value={focus}
          isDisabled={isSaving}
          onChange={setFocus}
        />
        <LengthInput
          id="flow-rest"
          label="Break time"
          max={MAX_BREAK_MINUTES}
          value={rest}
          isDisabled={isSaving}
          onChange={setRest}
        />
      </div>
      {error && (
        <p className="media-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary" disabled={isSaving}>
        {isSaving ? 'Saving…' : 'Save flow'}
      </button>
      <button
        type="button"
        className="quiet flow-cancel"
        disabled={isSaving}
        onClick={onCancel}
      >
        Cancel
      </button>
    </form>
  )
}

export default FlowForm
