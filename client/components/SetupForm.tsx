import { useState } from 'react'
import type { FormEvent, RefObject } from 'react'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES } from '../../models/session'
import type { Theme } from '../../models/session'
import LengthInput from './LengthInput'
import PresetPicker from './PresetPicker'
import ThemePicker from './ThemePicker'

interface Props {
  theme: Theme
  isDisabled: boolean
  onThemeChange: (theme: Theme) => void
  onStart: (focus: number, rest: number) => void
  startRef?: RefObject<HTMLButtonElement>
}

// Pseudocode:
//   keep the focus and break lengths as typed text (so the inputs can be
//   empty while editing)
//   show themes directly
//   group presets and both durations inside an expandable menu
//   presets fill in both lengths at once
//   on submit -> turn the text into numbers and call onStart
function SetupForm({
  theme,
  isDisabled,
  onThemeChange,
  onStart,
  startRef,
}: Props) {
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
    <form id="setup" className="setup" onSubmit={handleSubmit}>
      <ThemePicker
        theme={theme}
        isDisabled={isDisabled}
        onChange={onThemeChange}
      />
      <details
        className="focus-options"
        onInvalid={(event) => {
          event.currentTarget.open = true
        }}
      >
        <summary>
          Timer settings
          <span className="focus-summary-time">
            Focus {focus || '–'} · Break {rest || '–'} min
          </span>
        </summary>
        <div className="focus-options-body">
          <PresetPicker
            focus={Number(focus)}
            rest={Number(rest)}
            isDisabled={isDisabled}
            onPick={handlePresetPick}
          />
          <div className="duration-fields">
            <LengthInput
              id="focus"
              label="Focus time"
              max={MAX_FOCUS_MINUTES}
              value={focus}
              isDisabled={isDisabled}
              onChange={setFocus}
            />
            <LengthInput
              id="rest"
              label="Break time"
              max={MAX_BREAK_MINUTES}
              value={rest}
              isDisabled={isDisabled}
              onChange={setRest}
            />
          </div>
        </div>
      </details>
      <button
        type="submit"
        className="primary"
        id="start"
        ref={startRef}
        disabled={isDisabled}
      >
        Start
      </button>
    </form>
  )
}

export default SetupForm
