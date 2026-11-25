import type { ActiveSession } from '../../models/activeSession'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES } from '../../models/session'

// Kept the same as before so sessions saved by older versions still restore
export const SESSION_STORAGE_KEY = 'flowstate-active-v1'

// Pseudocode:
//   loadActiveSession  -> read the saved JSON, return it only if every
//                         field looks right (old or edited data is ignored)
//   storeActiveSession -> save the session, or remove it when null.
//                         Throws if the browser blocks storage.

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
    session.focus <= MAX_FOCUS_MINUTES &&
    Number.isFinite(session.rest) &&
    session.rest > 0 &&
    session.rest <= MAX_BREAK_MINUTES &&
    Number.isFinite(session.remaining) &&
    session.remaining >= 0 &&
    Number.isInteger(session.total) &&
    session.total >= 0 &&
    Number.isInteger(session.intervals) &&
    session.intervals >= 0
  )
}

export function loadActiveSession(): ActiveSession | null {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(SESSION_STORAGE_KEY) || 'null',
    )
    return isActiveSession(saved) ? saved : null
  } catch {
    return null
  }
}

export function storeActiveSession(session: ActiveSession | null): void {
  if (session) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY)
  }
}
