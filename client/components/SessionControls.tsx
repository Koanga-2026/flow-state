// Pseudocode:
//   when shown -> move keyboard focus to the pause button
//   render two buttons:
//     "Pause session" / "Resume session" -> onPause
//     "Finish session"                   -> onFinish
//   disable both while a save is in progress
//   use equal size, shape, and colour for both session actions

import { useEffect, useRef } from 'react'

interface Props {
  isPaused: boolean
  isBusy: boolean
  onPause: () => void
  onFinish: () => void
}

// Pause/resume and finish, shown during focus and breaks
function SessionControls({ isPaused, isBusy, onPause, onFinish }: Props) {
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
    </div>
  )
}

export default SessionControls
