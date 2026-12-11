// Pseudocode:
//   when shown -> move keyboard focus to the pause button
//   render three buttons:
//     "Pause session" / "Resume session" -> onPause (also the Space key)
//     "Finish session"                   -> onFinish
//     a speaker icon, pressed when muted -> onToggleSound (also the M key)
//   disable pause and finish while a save is in progress
//   use equal size, shape, and colour for both session actions

import { useEffect, useRef } from 'react'

interface Props {
  isPaused: boolean
  isBusy: boolean
  isMuted: boolean
  onPause: () => void
  onFinish: () => void
  onToggleSound: () => void
}

// Pause/resume and finish, shown during focus and breaks
function SessionControls({
  isPaused,
  isBusy,
  isMuted,
  onPause,
  onFinish,
  onToggleSound,
}: Props) {
  const pauseButton = useRef<HTMLButtonElement>(null)

  // Keyboard users land on the main action when the controls appear
  useEffect(() => {
    pauseButton.current?.focus()
  }, [])

  return (
    <div className="session-controls">
      <button
        ref={pauseButton}
        id="pause"
        className="quiet session-action"
        disabled={isBusy}
        aria-keyshortcuts="Space"
        onClick={onPause}
      >
        {isPaused ? 'Resume session' : 'Pause session'}
      </button>
      <button
        id="finish"
        className="quiet session-action"
        disabled={isBusy}
        onClick={onFinish}
      >
        Finish session
      </button>
      <button
        type="button"
        className="quiet session-action sound-toggle"
        aria-label="Mute sound"
        aria-pressed={isMuted}
        aria-keyshortcuts="M"
        title={isMuted ? 'Turn sound on (M)' : 'Mute sound (M)'}
        onClick={onToggleSound}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M4 9h4l5-4v14l-5-4H4z" />
          {isMuted ? (
            <path d="m17 9 5 6m0-6-5 6" />
          ) : (
            <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
          )}
        </svg>
      </button>
    </div>
  )
}

export default SessionControls
