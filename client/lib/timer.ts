import type { ActiveSession } from '../../models/activeSession'

export const SESSION_STORAGE_KEY = 'flowstate-active-v1'

export function remainingSeconds(
  session: ActiveSession,
  now = Date.now(),
): number {
  return session.paused
    ? session.remaining
    : Math.max(0, (session.deadline - now) / 1000)
}

export function focusSeconds(session: ActiveSession, now = Date.now()): number {
  if (session.phase !== 'focus') return session.total
  return (
    session.total +
    Math.max(0, Math.round(session.focus * 60 - remainingSeconds(session, now)))
  )
}

export function formatTime(seconds: number): string {
  const rounded = Math.ceil(seconds)
  return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`
}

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

export function isActiveSession(value: unknown): value is ActiveSession {
  if (!value || typeof value !== 'object') return false
  const session = value as ActiveSession
  return (
    Number.isInteger(session.id) &&
    session.id > 0 &&
    ['focus', 'break', 'ready'].includes(session.phase) &&
    typeof session.paused === 'boolean' &&
    Number.isFinite(session.deadline) &&
    Number.isFinite(session.focus) &&
    session.focus > 0 &&
    session.focus <= 180 &&
    Number.isFinite(session.rest) &&
    session.rest > 0 &&
    session.rest <= 60 &&
    Number.isFinite(session.remaining) &&
    session.remaining >= 0 &&
    Number.isInteger(session.total) &&
    session.total >= 0 &&
    Number.isInteger(session.intervals) &&
    session.intervals >= 0
  )
}
