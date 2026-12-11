import { test } from 'vitest'
import assert from 'node:assert/strict'
import {
  averageRating,
  averageSessionMinutes,
  currentStreak,
  dailyFocusMinutes,
  focusSecondsSince,
  rankRatings,
  startOfWeek,
  weekFocusMinutes,
  weeklyFocus,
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

test('the week starts on Monday, including when today is Sunday or Monday', () => {
  // NOW is Thursday 26 Nov, so the week started on Monday 23 Nov
  assert.deepEqual(startOfWeek(NOW), new Date(2026, 10, 23))
  assert.deepEqual(
    startOfWeek(new Date(2026, 10, 29, 20)), // Sunday
    new Date(2026, 10, 23),
  )
  assert.deepEqual(
    startOfWeek(new Date(2026, 10, 30, 8)), // the next Monday
    new Date(2026, 10, 30),
  )
})

test('this week runs Monday to Sunday and marks the days still to come', () => {
  const days = weekFocusMinutes(
    [sessionAt(3, 9, 1500), sessionAt(0, 9, 600)],
    NOW,
  )
  assert.equal(days.length, 7)
  assert.deepEqual(days[0].date, new Date(2026, 10, 23)) // Monday
  assert.deepEqual(days[6].date, new Date(2026, 10, 29)) // Sunday
  assert.deepEqual(
    days.map((day) => day.minutes),
    [25, 0, 0, 10, 0, 0, 0],
  )
  assert.deepEqual(
    days.map((day) => day.isFuture),
    [false, false, false, false, true, true, true],
  )
})

test('focus since a day only counts sessions from that day on', () => {
  const sessions = [
    sessionAt(0, 9, 600),
    sessionAt(3, 0, 300, 1), // first minute of Monday: included
    sessionAt(4, 23, 900, 59), // Sunday night before: excluded
  ]
  assert.equal(focusSecondsSince(sessions, startOfWeek(NOW)), 900)
})

test('average ignores 0-second sessions, uses whole minutes and is 0 with no data', () => {
  const sessions = [
    sessionAt(0, 9, 1500),
    sessionAt(1, 9, 1830),
    sessionAt(2, 9, 0),
  ]
  assert.equal(averageSessionMinutes(sessions), 27)
  assert.equal(averageSessionMinutes([]), 0)
})

test('average session rounds down, like the other focus totals', () => {
  assert.equal(averageSessionMinutes([sessionAt(0, 9, 44)]), 0)
  assert.equal(averageSessionMinutes([sessionAt(0, 9, 119)]), 1)
})

test('the average rating ignores skipped sessions, and is null with none', () => {
  assert.equal(averageRating([makeSession(), makeSession()]), null)
  assert.equal(
    averageRating([
      makeSession({ rating: 5 }),
      makeSession({ rating: 2 }),
      makeSession(),
    ]),
    3.5,
  )
})

test('ratings are grouped by flow, then best first, then most rated first', () => {
  const on = (day: number) => `2026-11-${day}T09:00:00.000Z`
  const ranking = rankRatings([
    makeSession({ theme: 'dusk', rating: 4 }),
    makeSession({ theme: 'ocean', rating: 4 }),
    makeSession({ theme: 'ocean', rating: 4 }),
    makeSession({
      flow_id: 1,
      flow_name: 'New name',
      image_url: 'https://cdn.example/new.jpg',
      rating: 5,
      started_at: on(22),
    }),
    makeSession({
      flow_id: 1,
      flow_name: 'Old',
      rating: 4,
      started_at: on(21),
    }),
    makeSession({ flow_name: 'Deleted flow', rating: 1 }),
  ])

  assert.deepEqual(
    ranking.map(({ name, average, count }) => [name, average, count]),
    [
      ['New name', 4.5, 2],
      ['Ocean focus', 4, 2],
      ['Dusk focus', 4, 1],
      ['Deleted flow', 1, 1],
    ],
  )
  assert.equal(ranking[0].imageUrl, 'https://cdn.example/new.jpg')
})

test('weekly focus compares this week so far with last week up to the same time', () => {
  // NOW is Thursday 26 Nov at 3pm, so this week began on Monday 23 Nov
  const week = weeklyFocus(
    [
      sessionAt(0, 9, 1800), // today
      sessionAt(3, 9, 600), // this Monday
      sessionAt(4, 23, 1200), // last Sunday, late: after this point last week
      sessionAt(7, 16, 1200), // last Thursday at 4pm: still to come then
      sessionAt(7, 9, 900), // last Thursday at 9am
      sessionAt(10, 9, 600), // last Monday
      sessionAt(11, 9, 9999), // the week before
    ],
    NOW,
  )

  assert.deepEqual(week, { thisWeek: 2400, lastWeek: 1500, change: 0.6 })
})

test('weekly focus has no change to show without focus last week', () => {
  assert.deepEqual(weeklyFocus([sessionAt(0, 9, 600)], NOW), {
    thisWeek: 600,
    lastWeek: 0,
    change: null,
  })
})
