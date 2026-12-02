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

describe('a session with an owner', () => {
  it('is only for them', () => {
    storeActiveSession(session, 'auth0|alice')

    expect(loadActiveSession('auth0|alice')).toEqual(session)
    expect(loadActiveSession('auth0|bob')).toBeNull()
    expect(loadActiveSession()).toBeNull()
  })

  it('is only removed by them', () => {
    storeActiveSession(session, 'auth0|alice')
    storeActiveSession(null, 'auth0|bob')
    storeActiveSession(null)
    expect(loadActiveSession('auth0|alice')).toEqual(session)

    storeActiveSession(null, 'auth0|alice')
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })
})

it('gives a session saved before owners were to whoever signs in', () => {
  storeActiveSession(session)

  expect(loadActiveSession('auth0|alice')).toEqual(session)
})
