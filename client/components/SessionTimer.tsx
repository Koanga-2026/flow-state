// Pseudocode:
//   pick the words for the current phase (focus, paused, break, ready)
//   -> keep focus/break headings available to screen readers, leaving the scene clear
//   -> render focus, guided breathing, or the final ten-second countdown
//   -> if the break is over: show "next focus or finish" buttons
//      otherwise: show pause/resume and finish buttons
//   while the browser keeps sound off: say how to turn it on, for as long as
//   it is off
//   Space pauses or resumes and M mutes, while a focus or break runs
//   announce phase and pause changes, without reading every timer tick aloud
//   announce the breathing pattern once as a break starts

import type { ActiveSession } from '../../models/activeSession'
import useSessionShortcuts from '../hooks/useSessionShortcuts'
import { getPhaseCopy } from '../lib/phaseCopy'
import SessionStage from './SessionStage'
import ReadyActions from './ReadyActions'
import SessionControls from './SessionControls'
import '../styles/sound.css'

interface Props {
  session: ActiveSession
  now: number
  isBusy: boolean
  isSoundOn?: boolean
  isMuted?: boolean
  onPause: () => void
  onToggleSound?: () => void
  onContinue: () => void
  onFinish: () => void
}

const BREATHING_PATTERN =
  'Breathe in for 4 seconds, hold for 4, breathe out for 4, hold for 4, and repeat.'

function getAnnouncement(session: ActiveSession): string {
  if (session.phase === 'ready') {
    return `Break complete. Start interval ${session.intervals + 1}, or finish your session.`
  }
  const name = session.phase === 'focus' ? 'Focus' : 'Break'
  if (session.paused) return `${name} paused.`
  const started = `${name} started.`
  return session.phase === 'break' ? `${started} ${BREATHING_PATTERN}` : started
}

// The screen shown while a session runs, following the Miro scene sequence.
function SessionTimer({
  session,
  now,
  isBusy,
  isSoundOn = true,
  isMuted = false,
  onPause,
  onToggleSound = () => {},
  onContinue,
  onFinish,
}: Props) {
  const copy = getPhaseCopy(session)
  useSessionShortcuts({
    isEnabled: session.phase !== 'ready' && !isBusy,
    onPause,
    onToggleSound,
  })

  return (
    <section
      id="session"
      className="session"
      data-phase={session.phase}
      aria-labelledby="session-title"
    >
      <span className="sr-only" role="status" aria-atomic="true">
        {getAnnouncement(session)}
      </span>
      <div className={session.phase === 'ready' ? 'session-copy' : 'sr-only'}>
        {copy.label && (
          <div className="eyebrow" id="phase-label">
            {copy.label}
          </div>
        )}
        <h1 id="session-title">{copy.title}</h1>
        <p id="session-subtitle">{copy.subtitle}</p>
      </div>
      {session.phase !== 'ready' && (
        <SessionStage session={session} now={now} caption={copy.caption} />
      )}
      {session.phase !== 'ready' && !isSoundOn && (
        <div className="sound-note">
          <p>
            {session.paused
              ? 'Sound is off. Resume to turn it on.'
              : 'Sound is off. Pause, then resume, to turn it on.'}
          </p>
        </div>
      )}
      {session.phase === 'ready' ? (
        <ReadyActions
          nextInterval={session.intervals + 1}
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
          isMuted={isMuted}
          onPause={onPause}
          onFinish={onFinish}
          onToggleSound={onToggleSound}
        />
      )}
    </section>
  )
}

export default SessionTimer
