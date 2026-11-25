export const PRESETS = [
  { label: 'Quick', focus: 15, rest: 3 },
  { label: 'Classic', focus: 25, rest: 5 },
  { label: 'Deep', focus: 50, rest: 10 },
]

interface Props {
  focus: number
  rest: number
  isDisabled: boolean
  onPick: (focus: number, rest: number) => void
}

// A preset shows as pressed when both lengths match it
function PresetPicker({ focus, rest, isDisabled, onPick }: Props) {
  return (
    <fieldset disabled={isDisabled} className="session-presets">
      <legend>FIND YOUR PACE</legend>
      <div className="preset-options">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="preset"
            aria-pressed={focus === preset.focus && rest === preset.rest}
            onClick={() => onPick(preset.focus, preset.rest)}
          >
            {preset.label}
            <small>
              {preset.focus} / {preset.rest} min
            </small>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default PresetPicker
