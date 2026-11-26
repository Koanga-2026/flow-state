import type { ActiveSession } from '../../models/activeSession'
import { remainingSeconds } from '../lib/timer'

interface Props {
  session: ActiveSession
  now: number
}

const STEPS = ['Breathe in', 'Hold', 'Breathe out', 'Hold']

// Pseudocode:
//   count elapsed break seconds from the timer, so pausing freezes the guide
//   repeat four seconds each: inhale -> hold -> exhale -> hold
//   move a dot around the square and show the seconds left in this step
//   position the dot by percentage so it follows the enlarged square on any screen
//   glide between timer updates; freeze immediately when the session is paused
//   announce each breathing instruction politely for screen-reader users
function BreathingGuide({ session, now }: Props) {
  const elapsed = Math.max(
    0,
    session.rest * 60 - remainingSeconds(session, now),
  )
  const step = Math.floor(elapsed / 4) % 4
  const seconds = 4 - (Math.floor(elapsed) % 4)
  const progress = (elapsed % 16) / 16
  const edgeProgress = (progress * 4) % 1
  const dotX =
    step === 0
      ? edgeProgress
      : step === 1
        ? 1
        : step === 2
          ? 1 - edgeProgress
          : 0
  const dotY =
    step === 0
      ? 0
      : step === 1
        ? edgeProgress
        : step === 2
          ? 1
          : 1 - edgeProgress

  return (
    <div
      className="breathing-guide"
      data-step={step}
      data-paused={session.paused}
    >
      <span id="breath" role="status" aria-atomic="true">
        {session.paused ? 'Breathing paused' : STEPS[step]}
      </span>
      <div className="breathing-square" aria-hidden="true">
        <span
          className="breathing-dot"
          style={{ left: `${dotX * 100}%`, top: `${dotY * 100}%` }}
        />
        <span className="breathing-count">{seconds}</span>
      </div>
      <span className="breathing-instructions">
        Inhale · Hold · Exhale · Hold
      </span>
    </div>
  )
}

export default BreathingGuide
