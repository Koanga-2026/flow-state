// Pseudocode:
//   when shown -> move focus to the question, so screen readers read it
//   say the session is saved, and how long the focus was
//   render a button for each rating, from bad to good, and Skip
//   choose a rating or save a note -> save feedback, say thanks, then close
//                   -> saving fails: say why, and stay so they can try again
//   skip            -> close without saving
//   disable everything while saving

import { useEffect, useRef, useState } from 'react'
import { MAX_REFLECTION_LENGTH } from '../../models/session'
import { useRateSession } from '../hooks/useSessionMutations'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import { formatDuration } from '../lib/format'
import { RATINGS } from '../lib/ratings'
import '../styles/ratings.css'

interface Props {
  sessionId: number
  focusSeconds: number
  notify: Notify
  onClose: () => void
}

// Shown after a session ends, in the same scene as the end of a break
function RateSession({ sessionId, focusSeconds, notify, onClose }: Props) {
  const rateSession = useRateSession()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [reflection, setReflection] = useState('')
  const note = reflection.trim()

  useEffect(() => headingRef.current?.focus(), [])

  async function handleSaveFeedback(rating?: number) {
    try {
      await rateSession.mutateAsync({
        id: sessionId,
        ...(rating === undefined ? {} : { rating }),
        ...(note ? { reflection: note } : {}),
      })
      notify(note ? 'Your note is saved.' : 'Thank you. Your rating is saved.')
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
        <p>
          You focused for {formatDuration(focusSeconds)}. Good or bad, it all
          helps you find your rhythm.
        </p>
      </div>
      <div className="session-reflection">
        <label htmlFor="session-reflection">
          What did you use this session for, and what did you get done?
          (optional)
        </label>
        <small id="session-reflection-hint">
          Your note will be saved in History so you can look back on it.
        </small>
        <textarea
          id="session-reflection"
          aria-describedby="session-reflection-hint"
          rows={3}
          maxLength={MAX_REFLECTION_LENGTH}
          value={reflection}
          disabled={rateSession.isPending}
          onChange={(event) => setReflection(event.target.value)}
        />
      </div>
      <div className="rate-options" role="group" aria-labelledby="rate-title">
        {RATINGS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="preset"
            disabled={rateSession.isPending}
            onClick={() => void handleSaveFeedback(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {note && (
        <button
          type="button"
          className="quiet rate-skip"
          disabled={rateSession.isPending}
          onClick={() => void handleSaveFeedback()}
        >
          Save note
        </button>
      )}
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
