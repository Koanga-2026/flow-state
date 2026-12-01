import { describe, expect, it } from 'vitest'
import type { ActiveSession } from '../../../models/activeSession'
import {
  advanceSession,
  focusSeconds,
  freezeSession,
  remainingSeconds,
  skipTimeAway,
  startNextFocus,
  startSession,
  toProgressUpdate,
  togglePause,
} from '../../../client/lib/timer'

// A 25/5 session whose focus started at 0 and ends at 1,500,000 ms
const session: ActiveSession = startSession(1, 25, 5, 0)

describe('startSession', () => {
  it('starts a running focus phase with nothing completed', () => {
    expect(session).toEqual({
      id: 1,
      focus: 25,
      rest: 5,
      phase: 'focus',
      deadline: 1_500_000,
      paused: false,
      remaining: 1500,
      total: 0,
      intervals: 0,
    })
  })
})

describe('remainingSeconds', () => {
  it('counts down to the deadline while running', () => {
    expect(remainingSeconds(session, 60_000)).toBe(1440)
  })

  it('never goes below zero', () => {
    expect(remainingSeconds(session, 9_000_000)).toBe(0)
  })

  it('uses the stored seconds while paused, whatever the time', () => {
    const paused = { ...session, paused: true, remaining: 900 }
    expect(remainingSeconds(paused, 2_000_000)).toBe(900)
  })
})

describe('focusSeconds', () => {
  it('counts the elapsed part of the current focus', () => {
    expect(focusSeconds(session, 60_000)).toBe(60)
  })

  it('adds earlier intervals to the current one', () => {
    expect(focusSeconds({ ...session, total: 1500 }, 60_000)).toBe(1560)
  })

  it('does not count break time', () => {
    const onBreak = advanceSession(session, 1_500_000)
    expect(focusSeconds(onBreak, 1_700_000)).toBe(1500)
  })
})

describe('togglePause', () => {
  it('pausing stores the seconds left', () => {
    const paused = togglePause(session, 600_000)
    expect(paused.paused).toBe(true)
    expect(paused.remaining).toBe(900)
  })

  it('resuming sets a new deadline from the seconds left', () => {
    const paused = togglePause(session, 600_000)
    const resumed = togglePause(paused, 5_000_000)
    expect(resumed.paused).toBe(false)
    expect(resumed.deadline).toBe(5_900_000)
  })
})

describe('freezeSession', () => {
  it('pauses with the seconds left, even if already paused', () => {
    expect(freezeSession(session, 600_000)).toMatchObject({
      paused: true,
      remaining: 900,
    })
  })
})

describe('advanceSession', () => {
  it('leaves an unfinished focus alone (same object)', () => {
    expect(advanceSession(session, 1_000_000)).toBe(session)
  })

  it('moves a finished focus to a break and counts a full interval', () => {
    const next = advanceSession(session, 1_500_000)
    expect(next).toMatchObject({
      phase: 'break',
      total: 1500,
      intervals: 1,
      deadline: 1_800_000,
    })
    expect(advanceSession(next, 1_500_000)).toBe(next)
  })

  it('stops at ready when the break ends and adds no focus time', () => {
    const rest = advanceSession(session, 1_500_000)
    const ready = advanceSession(rest, 1_800_000)
    expect(ready).toMatchObject({
      phase: 'ready',
      paused: true,
      remaining: 0,
    })
    expect(focusSeconds(ready)).toBe(1500)
    expect(advanceSession(ready, 9_000_000)).toBe(ready)
  })

  it('never advances a paused interval', () => {
    const paused = { ...session, paused: true }
    expect(advanceSession(paused, 9_000_000)).toBe(paused)
  })
})

describe('skipTimeAway', () => {
  const HOUR = 3_600_000

  it('leaves as much time as when the page was closed', () => {
    const back = skipTimeAway(session, 60_000, HOUR)

    expect(remainingSeconds(back, HOUR)).toBe(24 * 60)
    expect(focusSeconds(back, HOUR)).toBe(60)
  })

  it('changes nothing while paused', () => {
    const paused = togglePause(session, 60_000)

    expect(skipTimeAway(paused, 60_000, HOUR)).toBe(paused)
  })

  it('never gives more than a whole phase', () => {
    const back = skipTimeAway(session, -5 * HOUR, HOUR)

    expect(remainingSeconds(back, HOUR)).toBe(25 * 60)
  })

  it('takes no time off when the clock was set back', () => {
    expect(skipTimeAway(session, 60_000, 30_000).deadline).toBe(
      session.deadline,
    )
  })
})

describe('startNextFocus', () => {
  it('starts a fresh focus countdown and keeps the totals', () => {
    const ready = advanceSession(advanceSession(session, 1_500_000), 1_800_000)
    const next = startNextFocus(ready, 2_000_000)
    expect(next).toMatchObject({
      phase: 'focus',
      paused: false,
      deadline: 3_500_000,
      total: 1500,
      intervals: 1,
    })
  })
})

describe('toProgressUpdate', () => {
  it('reports intervals and focus seconds so far', () => {
    expect(toProgressUpdate(session, false, 60_000)).toEqual({
      intervals_completed: 0,
      total_focus_seconds: 60,
    })
  })

  it('adds an end time when finished', () => {
    expect(toProgressUpdate(session, true, 60_000)).toEqual({
      intervals_completed: 0,
      total_focus_seconds: 60,
      ended_at: '1970-01-01T00:01:00.000Z',
    })
  })
})
