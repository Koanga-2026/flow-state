import type { ActiveSession } from '../../models/activeSession'
import { MAX_BREAK_MINUTES, MAX_FOCUS_MINUTES } from '../../models/session'
import { skipTimeAway } from './timer'

// Kept the same as before so sessions saved by older versions still restore
export const SESSION_STORAGE_KEY = 'flowstate-active-v1'

// Pseudocode:
//   loadActiveSession  -> read the saved JSON, return it only if every
//                         field looks right (old or edited data is ignored)
//                         and it is this person's, carrying on from when
//                         the page was closed, if it was
//   storeActiveSession -> save the session, whose it is and, as the page
//                         closes, when that was; or remove it when
//                         null, unless it is someone else's.
//                         Throws if the browser blocks storage.
//   sessions saved by older versions have no owner, so anyone may have them

interface SavedSession extends ActiveSession {
  owner?: string // the Auth0 id of the person it belongs to
  closedAt?: number // timestamp (ms) when its page was closed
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

function readSaved(): SavedSession | null {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(SESSION_STORAGE_KEY) || 'null',
    )
    return isActiveSession(saved) ? saved : null
  } catch {
    return null
  }
}

function isSomeoneElses(saved: SavedSession, owner?: string): boolean {
  return saved.owner !== undefined && saved.owner !== owner
}

export function loadActiveSession(owner?: string): ActiveSession | null {
  const saved = readSaved()
  if (!saved || isSomeoneElses(saved, owner)) return null
  const { closedAt } = saved
  const session = { ...saved }
  delete session.owner
  delete session.closedAt
  return Number.isFinite(closedAt)
    ? skipTimeAway(session, Number(closedAt))
    : session
}

export function storeActiveSession(
  session: ActiveSession | null,
  owner?: string,
  closedAt?: number,
): void {
  if (session) {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ ...session, owner, closedAt }),
    )
    return
  }
  const saved = readSaved()
  if (saved && isSomeoneElses(saved, owner)) return
  localStorage.removeItem(SESSION_STORAGE_KEY)
}
