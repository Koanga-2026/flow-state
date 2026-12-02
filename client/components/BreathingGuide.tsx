// Pseudocode:
//   use elapsed break time to keep the circular guide in sync with the audio
//   grow the circle on inhale, shrink on exhale, and hold its size in between
//   show the current step and freeze the guide when paused
//   with reduced motion the circle is hidden, so count the seconds of each
//   step instead (e.g. "Breathe in · 2") to keep the pace
//   SessionTimer explains the pattern to screen readers once, because
//   announcing every four-second step would talk over the break

import type { ActiveSession } from '../../models/activeSession'
import { BREATH_STEP_SECONDS, breathingPosition } from '../lib/breathing'
import { remainingSeconds } from '../lib/timer'

interface Props {
  session: ActiveSession
  now: number
}

const STEPS = ['Breathe in', 'Hold', 'Breathe out', 'Hold']

function BreathingGuide({ session, now }: Props) {
  const elapsed = Math.max(
    0,
    session.rest * 60 - remainingSeconds(session, now),
  )
  const { step, progress } = breathingPosition(elapsed)
  // Ease both ends of each breath so the circle settles into the hold.
  const easedProgress = progress * progress * (3 - 2 * progress)
  const fill = [easedProgress, 1, 1 - easedProgress, 0][step]
  const scale = (20 + 80 * fill) / 100
  const count = Math.min(
    BREATH_STEP_SECONDS,
    Math.floor(progress * BREATH_STEP_SECONDS) + 1,
  )

  return (
    <>
      <div className="breathing-track" aria-hidden="true">
        <div
          className="breathing-fill"
          style={{ transform: `scale(${scale})` }}
        />
      </div>
      <span id="breath">
        <span>{session.paused ? 'Breathing paused' : STEPS[step]}</span>
        {!session.paused && (
          <span className="breath-count" aria-hidden="true">
            {' '}
            · {count}
          </span>
        )}
      </span>
    </>
  )
}

export default BreathingGuide
