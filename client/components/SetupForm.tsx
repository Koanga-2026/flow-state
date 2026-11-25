import { useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES } from '../../models/session'
import type { Theme } from '../../models/session'
import { capitalise } from '../lib/format'
import LengthInput from './LengthInput'
import PresetPicker from './PresetPicker'
import ThemePicker from './ThemePicker'

interface Props {
  theme: Theme
  isDisabled: boolean
  onThemeChange: (theme: Theme) => void
  onStart: (focus: number, rest: number) => void
}

// Pseudocode:
//   keep the focus and break lengths as typed text (so the inputs can be
//   empty while editing)
//   presets fill in both lengths at once
//   on submit -> turn the text into numbers and call onStart
function SetupForm({ theme, isDisabled, onThemeChange, onStart }: Props) {
  const [focus, setFocus] = useState('25')
  const [rest, setRest] = useState('5')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onStart(Number(focus), Number(rest))
  }

  function handlePresetPick(presetFocus: number, presetRest: number) {
    setFocus(String(presetFocus))
    setRest(String(presetRest))
  }

  return (
    <form id="setup" className="setup card" onSubmit={handleSubmit}>
      <div className="card-top">
        <span>YOUR NEXT SESSION</span>
        <span className="tiny-icon">✳</span>
      </div>
      <h2>A little intention goes a long way.</h2>
      <p className="session-preview">
        {focus || '—'} min focus · {rest || '—'} min break · {capitalise(theme)}
      </p>
      <details className="customise-session">
        <summary>
          Customise session <span aria-hidden="true">＋</span>
        </summary>
        <div className="customise-content">
          <PresetPicker
            focus={Number(focus)}
            rest={Number(rest)}
            isDisabled={isDisabled}
            onPick={handlePresetPick}
          />
          <div className="intervals">
            <LengthInput
              id="focus"
              label="Focus time"
              max={MAX_FOCUS_MINUTES}
              value={focus}
              isDisabled={isDisabled}
              onChange={setFocus}
            />
            <span className="interval-divider">/</span>
            <LengthInput
              id="rest"
              label="Break time"
              max={MAX_BREAK_MINUTES}
              value={rest}
              isDisabled={isDisabled}
              onChange={setRest}
            />
          </div>
          <ThemePicker
            theme={theme}
            isDisabled={isDisabled}
            onChange={onThemeChange}
          />
          <p className="customise-note">
            Lo-fi plays during focus, meditation during breaks. Use the Sound
            on/off button to mute music.
          </p>
          <p className="customise-note">
            Focus: 1–{MAX_FOCUS_MINUTES} minutes. Break: 1–{MAX_BREAK_MINUTES}{' '}
            minutes.
          </p>
        </div>
      </details>
      <button
        type="submit"
        className="primary"
        id="start"
        disabled={isDisabled}
      >
        Begin focus <span>↗</span>
      </button>
      <p className="small-note">A fresh start, whenever you need one.</p>
    </form>
  )
}

export default SetupForm
