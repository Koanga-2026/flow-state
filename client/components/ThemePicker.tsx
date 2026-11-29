// Pseudocode:
//   for each theme (lofi, forest, ocean, dusk)
//     -> render a button with a colour swatch and the theme name
//     -> mark it pressed if it is the chosen theme
//     -> clicking it calls onChange with that theme
//   disable every button while a session is starting

import { THEMES } from '../../models/session'
import type { Theme } from '../../models/session'
import { capitalise } from '../lib/format'

interface Props {
  theme: Theme
  isDisabled: boolean
  onChange: (theme: Theme) => void
}

function ThemePicker({ theme, isDisabled, onChange }: Props) {
  return (
    <fieldset disabled={isDisabled}>
      <legend className="sr-only">Theme</legend>
      <div className="themes">
        {THEMES.map((scene) => (
          <button
            key={scene}
            type="button"
            data-scene={scene}
            className={`scene${theme === scene ? ' selected' : ''}`}
            aria-pressed={theme === scene}
            onClick={() => onChange(scene)}
          >
            <span className={`swatch ${scene}`} />
            {capitalise(scene)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default ThemePicker
