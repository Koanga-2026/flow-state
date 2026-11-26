// Pseudocode:
//   when shown -> move keyboard focus to the numbered continue button
//   render two buttons:
//     "Continue to next interval #N" -> onContinue
//     "Finish session"               -> onFinish
//   disable both while a save is in progress
//   use the same size and shape as the running session's controls

import { useEffect, useRef } from 'react'

interface Props {
  isBusy: boolean
  onContinue: () => void
  onFinish: () => void
  nextInterval: number
}

// Continue-or-finish choice shown after a break ends
function ReadyActions({ isBusy, onContinue, onFinish, nextInterval }: Props) {
  const continueButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    continueButton.current?.focus()
  }, [])

  return (
    <div id="break-actions">
      <button
        ref={continueButton}
        id="continue"
        className="quiet session-action"
        disabled={isBusy}
        onClick={onContinue}
      >
        Continue to next interval #{nextInterval}
      </button>
      <button
        id="break-finish"
        className="quiet session-action"
        disabled={isBusy}
        onClick={onFinish}
      >
        Finish session
      </button>
    </div>
  )
}

export default ReadyActions
