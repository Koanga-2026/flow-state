import { test } from 'vitest'
import assert from 'node:assert/strict'
import {
  advanceSession,
  focusSeconds,
  formatTime,
  isActiveSession,
  remainingSeconds,
} from './timer.ts'
import type { ActiveSession } from '../../models/activeSession.ts'

const session: ActiveSession = {
  id: 1,
  focus: 25,
  rest: 5,
  phase: 'focus',
  deadline: 1_500_000,
  paused: false,
  remaining: 1500,
  total: 0,
  intervals: 0,
}

test('running and paused timers calculate elapsed focus correctly', () => {
  assert.equal(remainingSeconds(session, 60_000), 1440)
  assert.equal(focusSeconds(session, 60_000), 60)
  assert.equal(
    remainingSeconds({ ...session, paused: true, remaining: 900 }, 2_000_000),
    900,
  )
  assert.equal(formatTime(60.1), '01:01')
})
test('completed focus advances once and counts a full interval', () => {
  const next = advanceSession(session, 1_500_000)
  assert.equal(next.phase, 'break')
  assert.equal(next.total, 1500)
  assert.equal(next.intervals, 1)
  assert.equal(next.deadline, 1_800_000)
  assert.equal(advanceSession(next, 1_500_000), next)
})
test('completed break waits for the user and never adds focus time', () => {
  const rest = advanceSession(session, 1_500_000)
  const ready = advanceSession(rest, 1_800_000)
  assert.equal(ready.phase, 'ready')
  assert.equal(ready.paused, true)
  assert.equal(ready.remaining, 0)
  assert.equal(focusSeconds(ready), 1500)
  assert.equal(advanceSession(ready, 9_000_000), ready)
})
test('paused intervals never advance and invalid recovery data is rejected', () => {
  const paused = { ...session, paused: true }
  assert.equal(advanceSession(paused, 9_000_000), paused)
  assert.equal(isActiveSession(session), true)
  assert.equal(isActiveSession({ ...session, total: -1 }), false)
  assert.equal(isActiveSession({ id: 1 }), false)
})
