// Pseudocode:
//   render the brand link (back to home) and the tagline
//   -> render the sound button showing "Sound on" or "Sound off"
//   -> clicking it calls onToggleSound

interface Props {
  isSoundOn: boolean
  onToggleSound: () => void
}

function Header({ isSoundOn, onToggleSound }: Props) {
  return (
    <header>
      <a href="/" className="brand" aria-label="Flowstate home">
        <span className="brand-mark">◒</span> flowstate
        <span className="brand-dot">.</span>
      </a>
      <span className="team">A LITTLE SPACE FOR YOUR MIND</span>
      <button
        id="sound"
        className="quiet"
        aria-pressed={isSoundOn}
        onClick={onToggleSound}
      >
        {isSoundOn ? '◉ Sound on' : '◌ Sound off'}
      </button>
    </header>
  )
}

export default Header
