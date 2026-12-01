import type { ActiveSession } from '../../models/activeSession'
import type { SessionUpdate } from '../../models/session'

// Pseudocode (how the timer works):
//   - A running phase stores a `deadline` timestamp instead of counting down,
//     so the timer stays correct even if the tab sleeps.
//   - Pausing stores the seconds left in `remaining`; resuming turns that
//     back into a new deadline.
//   - Time after the page was closed does not count: the deadline moves on
//     by as long as it was away.
//   - When focus reaches 0 -> add a full interval to the total and start
//     the break.
//   - When the break reaches 0 -> stop at 'ready' and wait for the user to
//     start the next focus or finish.

export function remainingSeconds(
  session: ActiveSession,
  now = Date.now(),
): number {
  return session.paused
    ? session.remaining
    : Math.max(0, (session.deadline - now) / 1000)
}

// Focus seconds so far: earlier intervals plus the current one
export function focusSeconds(session: ActiveSession, now = Date.now()): number {
  if (session.phase !== 'focus') return session.total
  const phaseSeconds = session.focus * 60
  const elapsed = Math.round(phaseSeconds - remainingSeconds(session, now))
  return session.total + Math.max(0, elapsed)
}

export function startSession(
  id: number,
  focus: number,
  rest: number,
  now = Date.now(),
): ActiveSession {
  return {
    id,
    focus,
    rest,
    phase: 'focus',
    deadline: now + focus * 60_000,
    paused: false,
    remaining: focus * 60,
    total: 0,
    intervals: 0,
  }
}

export function togglePause(
  session: ActiveSession,
  now = Date.now(),
): ActiveSession {
  if (session.paused) {
    return {
      ...session,
      deadline: now + session.remaining * 1000,
      paused: false,
    }
  }
  return { ...session, remaining: remainingSeconds(session, now), paused: true }
}

export function freezeSession(
  session: ActiveSession,
  now = Date.now(),
): ActiveSession {
  return { ...session, remaining: remainingSeconds(session, now), paused: true }
}

// Carries on from the moment the page was closed
export function skipTimeAway(
  session: ActiveSession,
  closedAt: number,
  now = Date.now(),
): ActiveSession {
  if (session.paused) return session
  const minutes = session.phase === 'focus' ? session.focus : session.rest
  const deadline = session.deadline + Math.max(0, now - closedAt)
  // Never more than a whole phase, whatever the clock says
  return { ...session, deadline: Math.min(deadline, now + minutes * 60_000) }
}

export function startNextFocus(
  session: ActiveSession,
  now = Date.now(),
): ActiveSession {
  return {
    ...session,
    phase: 'focus',
    deadline: now + session.focus * 60_000,
    paused: false,
  }
}

// Returns the same object when nothing changed, so callers can compare
export function advanceSession(
  session: ActiveSession,
  now = Date.now(),
): ActiveSession {
  if (
    session.paused ||
    session.phase === 'ready' ||
    remainingSeconds(session, now) > 0
  )
    return session
  if (session.phase === 'focus') {
    return {
      ...session,
      total: session.total + Math.round(session.focus * 60),
      intervals: session.intervals + 1,
      phase: 'break',
      deadline: now + session.rest * 60_000,
    }
  }
  return { ...session, phase: 'ready', remaining: 0, paused: true }
}

// The PATCH body that saves this session's progress
export function toProgressUpdate(
  session: ActiveSession,
  isFinished = false,
  now = Date.now(),
): SessionUpdate {
  return {
    intervals_completed: session.intervals,
    total_focus_seconds: focusSeconds(session, now),
    ...(isFinished ? { ended_at: new Date(now).toISOString() } : {}),
  }
}
