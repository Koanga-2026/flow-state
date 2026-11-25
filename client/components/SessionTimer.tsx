// Pseudocode:
//   pick the words for the current phase (focus, paused, break, ready)
//   -> render the label, title and subtitle
//   -> render the countdown ring
//   -> if the break is over: show "next focus or finish" buttons
//      otherwise: show pause/resume and finish buttons

import type { ActiveSession } from '../../models/activeSession'
import { getPhaseCopy } from '../lib/phaseCopy'
import ProgressRing from './ProgressRing'
import ReadyActions from './ReadyActions'
import SessionControls from './SessionControls'

interface Props {
  session: ActiveSession
  now: number
  isBusy: boolean
  onPause: () => void
  onContinue: () => void
  onFinish: () => void
}

// The screen shown while a session runs: words, countdown ring, buttons
function SessionTimer({
  session,
  now,
  isBusy,
  onPause,
  onContinue,
  onFinish,
}: Props) {
  const copy = getPhaseCopy(session)

  return (
    <section id="session" className="session" data-phase={session.phase}>
      <div className="eyebrow" id="phase-label">
        {copy.label}
      </div>
      <h1 id="session-title">{copy.title}</h1>
      <p id="session-subtitle">{copy.subtitle}</p>
      <ProgressRing session={session} now={now} caption={copy.caption} />
      {session.phase === 'ready' ? (
        <ReadyActions
          isBusy={isBusy}
          onContinue={onContinue}
          onFinish={onFinish}
        />
      ) : (
        // A new key per phase remounts the buttons, moving keyboard focus
        // to Pause when a break starts
        <SessionControls
          key={session.phase}
          isPaused={session.paused}
          isBusy={isBusy}
          onPause={onPause}
          onFinish={onFinish}
        />
      )}
    </section>
  )
}

export default SessionTimer
