import type { ActiveSession } from '../../models/activeSession'
import { formatTime } from '../lib/format'
import { remainingSeconds } from '../lib/timer'

// 2 × π × radius (150): the full length of the ring's stroke
const RING_LENGTH = 942.478

interface Props {
  session: ActiveSession
  now: number
  caption: string
}

// Pseudocode:
//   work out the seconds left and the phase length
//   -> hide part of the ring's stroke in proportion to the time used
//   -> show the countdown, the caption, and breathing cues during breaks
function ProgressRing({ session, now, caption }: Props) {
  const isFocus = session.phase === 'focus'
  const phaseSeconds = (isFocus ? session.focus : session.rest) * 60
  // `now` can lag a fresh start by one tick; never show more than the phase
  const seconds = Math.min(
    phaseSeconds,
    Math.ceil(remainingSeconds(session, now)),
  )
  const fractionLeft = Math.min(1, seconds / phaseSeconds)

  return (
    <div className="timer-shell">
      <svg viewBox="0 0 320 320" aria-hidden="true">
        <circle className="track" cx="160" cy="160" r="150" />
        <circle
          id="progress"
          cx="160"
          cy="160"
          r="150"
          style={{ strokeDashoffset: RING_LENGTH * (1 - fractionLeft) }}
        />
      </svg>
      <div className="timer-content">
        {session.phase === 'break' && (
          <span id="breath">
            {/* Alternates every 4 seconds */}
            {Math.floor(now / 4000) % 2 ? 'Breathe out' : 'Breathe in'}
          </span>
        )}
        <span id="timer" role="timer">
          {formatTime(seconds)}
        </span>
        <span id="timer-caption">{caption}</span>
      </div>
    </div>
  )
}

export default ProgressRing
