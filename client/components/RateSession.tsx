// Pseudocode:
//   when shown -> move focus to the question, so screen readers read it
//   say the session is saved
//   render a button for each rating, from bad to good, and Skip
//   choose a rating -> save it, say thanks, then close
//                   -> saving fails: say why, and stay so they can try again
//   skip            -> close without saving
//   disable everything while saving

import { useEffect, useRef } from 'react'
import { useRateSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { RATINGS } from '../lib/ratings'
import '../styles/ratings.css'

interface Props {
  sessionId: number
  notify: Notify
  onClose: () => void
}

// Shown after a session ends, in the same scene as the end of a break
function RateSession({ sessionId, notify, onClose }: Props) {
  const rateSession = useRateSession()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => headingRef.current?.focus(), [])

  async function handleRate(rating: number) {
    try {
      await rateSession.mutateAsync({ id: sessionId, rating })
      notify('Thank you. Your rating is saved.')
      onClose()
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  return (
    <section
      className="session rate-session"
      data-phase="ready"
      aria-labelledby="rate-title"
    >
      <div className="session-copy">
        <div className="eyebrow" id="rate-saved">
          SESSION SAVED
        </div>
        <h1
          id="rate-title"
          ref={headingRef}
          tabIndex={-1}
          aria-describedby="rate-saved"
        >
          How did that feel?
        </h1>
        <p>Good or bad, it all helps you find your rhythm.</p>
      </div>
      <div className="rate-options" role="group" aria-labelledby="rate-title">
        {RATINGS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="preset"
            disabled={rateSession.isPending}
            onClick={() => void handleRate(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="quiet rate-skip"
        disabled={rateSession.isPending}
        onClick={onClose}
      >
        Skip
      </button>
    </section>
  )
}

export default RateSession
