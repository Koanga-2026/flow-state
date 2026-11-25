// Pseudocode:
//   render a labelled number input for minutes (1 to max)
//   -> keep the value as text so the box can be empty while typing
//   -> every change calls onChange with the new text

interface Props {
  id: string
  label: string
  max: number
  value: string
  isDisabled: boolean
  onChange: (value: string) => void
}

// A minutes field used for both the focus and the break length
function LengthInput({ id, label, max, value, isDisabled, onChange }: Props) {
  return (
    <label>
      {label}
      <div className="number-input">
        <input
          id={id}
          type="number"
          min="1"
          max={max}
          required
          disabled={isDisabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>min</span>
      </div>
    </label>
  )
}

export default LengthInput
