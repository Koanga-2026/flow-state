import { test } from 'vitest'
import assert from 'node:assert/strict'
import {
  averageSessionMinutes,
  bestTimeOfDay,
  currentStreak,
  dailyFocusMinutes,
  recentFocusSeconds,
} from '../../../client/lib/insights'
import { makeSession } from '../../helpers/fixtures'

// Dates are built in local time so the tests pass in any time zone
const NOW = new Date(2026, 10, 26, 15, 0) // 26 Nov, 3pm

// A session that started `daysAgo` days before NOW, at a local time
function sessionAt(
  daysAgo: number,
  hour: number,
  focusSeconds: number,
  minute = 0,
) {
  const started = new Date(2026, 10, 26 - daysAgo, hour, minute)
  return makeSession({
    started_at: started.toISOString(),
    total_focus_seconds: focusSeconds,
  })
}

test('daily minutes run oldest first, fill empty days with 0 and add up each day', () => {
  const days = dailyFocusMinutes(
    [sessionAt(0, 9, 1500), sessionAt(0, 13, 600), sessionAt(2, 9, 3000)],
    7,
    NOW,
  )
  assert.equal(days.length, 7)
  assert.deepEqual(days[0].date, new Date(2026, 10, 20))
  assert.deepEqual(days[6].date, new Date(2026, 10, 26))
  assert.deepEqual(
    days.map((day) => day.minutes),
    [0, 0, 0, 0, 50, 0, 35],
  )
})

test('a late-night session counts on the day it started', () => {
  const days = dailyFocusMinutes([sessionAt(1, 23, 1800, 30)], 2, NOW)
  assert.deepEqual(
    days.map((day) => day.minutes),
    [30, 0],
  )
})

test('streak counts days in a row with focus, and a gap resets it', () => {
  const sessions = [
    sessionAt(0, 9, 600),
    sessionAt(1, 9, 600),
    sessionAt(2, 9, 600),
    sessionAt(4, 9, 600),
  ]
  assert.equal(currentStreak(sessions, NOW), 3)
})

test('streak keeps counting yesterday when there is no focus yet today', () => {
  const sessions = [sessionAt(1, 9, 600), sessionAt(2, 9, 600)]
  assert.equal(currentStreak(sessions, NOW), 2)
})

test('streak is 0 with no sessions or when the last focus was 2+ days ago', () => {
  assert.equal(currentStreak([], NOW), 0)
  assert.equal(currentStreak([sessionAt(2, 9, 600)], NOW), 0)
})

test('an abandoned 0-second session does not count as a focus day', () => {
  const sessions = [sessionAt(0, 9, 0), sessionAt(1, 9, 600)]
  assert.equal(currentStreak(sessions, NOW), 1)
})

test('recent focus only includes sessions from the last N days', () => {
  const sessions = [
    sessionAt(0, 9, 600),
    sessionAt(6, 0, 300, 1), // first minute of the oldest day: included
    sessionAt(7, 23, 900, 59), // the day before: excluded
  ]
  assert.equal(recentFocusSeconds(sessions, 7, NOW), 900)
})

test('average ignores 0-second sessions, rounds to minutes and is 0 with no data', () => {
  const sessions = [
    sessionAt(0, 9, 1500),
    sessionAt(1, 9, 1830),
    sessionAt(2, 9, 0),
  ]
  assert.equal(averageSessionMinutes(sessions), 28)
  assert.equal(averageSessionMinutes([]), 0)
})

test('best time of day picks the part with the most focus', () => {
  const sessions = [
    sessionAt(0, 8, 600),
    sessionAt(1, 19, 1200),
    sessionAt(2, 20, 600),
    sessionAt(3, 23, 300),
  ]
  assert.equal(bestTimeOfDay(sessions), 'evening')
})

test('best time of day breaks ties towards the earlier part and is null with no focus', () => {
  const tie = [sessionAt(0, 14, 600), sessionAt(1, 6, 600)]
  assert.equal(bestTimeOfDay(tie), 'morning')
  assert.equal(bestTimeOfDay([]), null)
  assert.equal(bestTimeOfDay([sessionAt(0, 9, 0)]), null)
})
