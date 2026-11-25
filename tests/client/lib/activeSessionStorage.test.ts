// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  SESSION_STORAGE_KEY,
  isActiveSession,
  loadActiveSession,
  storeActiveSession,
} from '../../../client/lib/activeSessionStorage'
import { startSession } from '../../../client/lib/timer'

const session = startSession(7, 25, 5, 0)

beforeEach(() => {
  localStorage.clear()
})

describe('isActiveSession', () => {
  it('accepts a valid session', () => {
    expect(isActiveSession(session)).toBe(true)
  })

  it.each([
    ['null', null],
    ['a partial object', { id: 1 }],
    ['a negative total', { ...session, total: -1 }],
    ['an unknown phase', { ...session, phase: 'nap' }],
    ['a focus over 180 minutes', { ...session, focus: 181 }],
    ['a zero id', { ...session, id: 0 }],
  ])('rejects %s', (_, value) => {
    expect(isActiveSession(value)).toBe(false)
  })
})

describe('storeActiveSession and loadActiveSession', () => {
  it('round-trips a session through localStorage', () => {
    storeActiveSession(session)
    expect(loadActiveSession()).toEqual(session)
  })

  it('removes the saved session when given null', () => {
    storeActiveSession(session)
    storeActiveSession(null)
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
    expect(loadActiveSession()).toBeNull()
  })

  it('ignores corrupted or invalid saved data', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{not json')
    expect(loadActiveSession()).toBeNull()
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ id: 1 }))
    expect(loadActiveSession()).toBeNull()
  })
})
