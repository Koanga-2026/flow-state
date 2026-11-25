// Pseudocode:
//   when shown -> move keyboard focus to "Start next focus"
//   render two buttons:
//     "Start next focus" -> onContinue
//     "Finish for now"   -> onFinish
//   disable both while a save is in progress

import { useEffect, useRef } from 'react'

interface Props {
  isBusy: boolean
  onContinue: () => void
  onFinish: () => void
}

// Continue-or-finish choice shown after a break ends
function ReadyActions({ isBusy, onContinue, onFinish }: Props) {
  const continueButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    continueButton.current?.focus()
  }, [])

  return (
    <div id="break-actions">
      <button
        ref={continueButton}
        id="continue"
        className="primary"
        disabled={isBusy}
        onClick={onContinue}
      >
        Start next focus
      </button>
      <button
        id="break-finish"
        className="quiet"
        disabled={isBusy}
        onClick={onFinish}
      >
        Finish for now
      </button>
    </div>
  )
}

export default ReadyActions
