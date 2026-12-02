// Pseudocode:
//   show a circular timer during focus and the final ten seconds
//   during the rest of a break, place the breathing guide around the timer
//   freeze the display when the interval is paused
//   on the first break, spell out the breathing pattern under the circle

import type { CSSProperties } from 'react'
import type { ActiveSession } from '../../models/activeSession'
import { formatTime } from '../lib/format'
import { remainingSeconds } from '../lib/timer'
import BreathingGuide from './BreathingGuide'
import '../styles/guidance.css'

interface Props {
  session: ActiveSession
  now: number
  caption: string
}

function SessionStage({ session, now, caption }: Props) {
  const duration =
    (session.phase === 'focus' ? session.focus : session.rest) * 60
  const timeLeft = Math.min(duration, remainingSeconds(session, now))
  const seconds = Math.ceil(timeLeft)
  const percentLeft = (timeLeft / duration) * 100
  const isCountdown = seconds > 0 && seconds <= 10

  const isBreathing = session.phase === 'break' && !isCountdown
  const progressStyle = {
    '--time-remaining': `${percentLeft}%`,
  } as CSSProperties

  return (
    <div className="session-stage" data-paused={session.paused}>
      <div className="stage-clock">
        <div
          key={session.phase}
          className="session-progress"
          role="progressbar"
          aria-label="Interval time remaining"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percentLeft)}
          aria-valuetext={`${seconds} seconds remaining`}
          style={progressStyle}
        />
        {isBreathing ? (
          <BreathingGuide session={session} now={now} />
        ) : (
          <span className="stage-caption">{caption}</span>
        )}
        <span
          id="timer"
          className="stage-timer"
          role="timer"
          aria-live="off"
          aria-label={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`}
        >
          {formatTime(seconds)}
        </span>
      </div>
      {isBreathing && session.intervals === 1 && (
        // Screen readers hear the pattern as the break starts
        <p className="breath-hint" aria-hidden="true">
          In for 4, hold for 4, out for 4, hold for 4.
        </p>
      )}
    </div>
  )
}

export default SessionStage
