// Pseudocode:
//   render the brand link (back to home) and the tagline
//   -> render the sound button showing "Sound on" or "Sound off"
//   -> clicking it calls onToggleSound
//   -> when no session is running, show Sign in / Sign out
//      (signing in leaves the page, which would stop a running timer)

import AuthButtons from './AuthButtons'

interface Props {
  isSoundOn: boolean
  isSessionActive: boolean
  onToggleSound: () => void
}

function Header({ isSoundOn, isSessionActive, onToggleSound }: Props) {
  return (
    <header>
      <a href="/" className="brand" aria-label="Flowstate home">
        <span className="brand-mark">◒</span> flowstate
        <span className="brand-dot">.</span>
      </a>
      <span className="team">A LITTLE SPACE FOR YOUR MIND</span>
      <div className="header-actions">
        <button
          id="sound"
          className="quiet"
          aria-pressed={isSoundOn}
          onClick={onToggleSound}
        >
          {isSoundOn ? '◉ Sound on' : '◌ Sound off'}
        </button>
        {!isSessionActive && <AuthButtons />}
      </div>
    </header>
  )
}

export default Header
