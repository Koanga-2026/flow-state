import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../models/activeSession'
import { formatTime, remainingSeconds } from '../lib/timer'

interface Props {
  session: ActiveSession
  now: number
  busy: boolean
  onPause: () => void
  onContinue: () => void
  onFinish: () => void
}

export function SessionTimer({
  session,
  now,
  busy,
  onPause,
  onContinue,
  onFinish,
}: Props) {
  const pauseButton = useRef<HTMLButtonElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const isBreak = session.phase === 'break'
  const isReady = session.phase === 'ready'
  const seconds = Math.ceil(remainingSeconds(session, now))
  const duration = (isBreak || isReady ? session.rest : session.focus) * 60
  const label = isReady
    ? 'A MOMENT WELL SPENT'
    : isBreak
      ? 'ROOM TO RESET'
      : session.paused
        ? 'TAKE YOUR TIME'
        : 'TIME TO FOCUS'
  const title = isReady
    ? 'Ready when you are.'
    : isBreak
      ? 'Let your mind wander.'
      : session.paused
        ? 'A moment of stillness.'
        : 'Just this moment.'
  const subtitle = isReady
    ? 'Begin another interval, or carry this calm into your day.'
    : isBreak
      ? 'Soften your shoulders. Unclench your jaw. Breathe.'
      : 'You don’t have to do everything. Just the next thing.'

  useEffect(() => {
    if (isReady) continueButton.current?.focus()
    else pauseButton.current?.focus()
  }, [session.phase, isReady])

  return (
    <section id="session" className="session" data-phase={session.phase}>
      <div className="eyebrow" id="phase-label">
        {label}
      </div>
      <h1 id="session-title">{title}</h1>
      <p id="session-subtitle">{subtitle}</p>
      <div className="timer-shell">
        <svg viewBox="0 0 320 320" aria-hidden="true">
          <circle className="track" cx="160" cy="160" r="150" />
          <circle
            id="progress"
            cx="160"
            cy="160"
            r="150"
            style={{
              strokeDashoffset: 942.478 * (1 - Math.min(1, seconds / duration)),
            }}
          />
        </svg>
        <div className="timer-content">
          {isBreak && (
            <span id="breath">
              {Math.floor(now / 4000) % 2 ? 'Breathe out' : 'Breathe in'}
            </span>
          )}
          <span id="timer" role="timer">
            {formatTime(seconds)}
          </span>
          <span id="timer-caption">
            {isBreak || isReady ? 'BREAK' : 'FOCUS'} / INTERVAL{' '}
            {String(session.intervals + 1).padStart(2, '0')}
          </span>
        </div>
      </div>
      {isReady ? (
        <div id="break-actions">
          <button
            ref={continueButton}
            id="continue"
            className="primary"
            disabled={busy}
            onClick={onContinue}
          >
            Start next focus
          </button>
          <button
            id="break-finish"
            className="quiet"
            disabled={busy}
            onClick={onFinish}
          >
            Finish for now
          </button>
        </div>
      ) : (
        <div className="session-controls">
          <button
            ref={pauseButton}
            id="pause"
            className="primary"
            disabled={busy}
            onClick={onPause}
          >
            {session.paused ? 'Resume session' : 'Pause session'}
          </button>
          <button
            id="finish"
            className="quiet"
            disabled={busy}
            onClick={onFinish}
          >
            Finish session
          </button>
        </div>
      )}
    </section>
  )
}
