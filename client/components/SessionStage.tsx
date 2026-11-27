import type { ActiveSession } from '../../models/activeSession'
import { formatTime } from '../lib/format'
import { remainingSeconds } from '../lib/timer'
import BreathingGuide from './BreathingGuide'

interface Props {
  session: ActiveSession
  now: number
  caption: string
}

// Pseudocode:
//   show a remaining-time bar across the top of the scene
//   normally -> small timer at top left; leave the focus scene unobstructed
//   break -> place the breathing guide in the middle of the calm scene
//   final ten seconds -> move the timer into the middle and hide the guide
//   paused -> freeze time and show a clear paused message
function SessionStage({ session, now, caption }: Props) {
  const duration =
    (session.phase === 'focus' ? session.focus : session.rest) * 60
  const seconds = Math.max(
    0,
    Math.min(duration, Math.ceil(remainingSeconds(session, now))),
  )
  const percentLeft = Math.min(100, (seconds / duration) * 100)
  const isCountdown = seconds > 0 && seconds <= 10

  return (
    <div
      className="session-stage"
      data-countdown={isCountdown}
      data-paused={session.paused}
    >
      <div
        className="session-progress"
        role="progressbar"
        aria-label="Interval time remaining"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percentLeft)}
        aria-valuetext={`${seconds} seconds remaining`}
      >
        <span style={{ transform: `scaleX(${percentLeft / 100})` }} />
      </div>
      <span
        id="timer"
        className="stage-timer"
        role="timer"
        aria-live="off"
        aria-label={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`}
      >
        {formatTime(seconds)}
      </span>
      <span className="stage-caption">{caption}</span>
      <div className="stage-center">
        {isCountdown ? (
          <span className="countdown-note">
            {session.paused
              ? 'Countdown paused'
              : session.phase === 'focus'
                ? 'Your break is next'
                : 'Almost ready'}
          </span>
        ) : session.phase === 'break' ? (
          <BreathingGuide session={session} now={now} />
        ) : session.paused ? (
          <p className="stage-paused">Focus paused</p>
        ) : null}
      </div>
    </div>
  )
}

export default SessionStage
