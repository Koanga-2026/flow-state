// Pseudocode:
//   turn saved sessions into the numbers for the "Your rhythm" section
//   days are the viewer's local calendar days, and a session counts on
//   the day it started
//     dailyFocusMinutes     -> focus minutes for each of the last N days
//     weekFocusMinutes      -> focus minutes for Monday to Sunday this week
//     startOfWeek           -> this week's Monday
//     focusSecondsSince     -> total focus since a given day
//     currentStreak         -> days in a row with some focus, up to today
//     averageSessionMinutes -> average focus per session that had any
//     averageRating         -> average rating of the rated sessions
//     rankRatings           -> each flow's (or theme's) average, best first
//     bestTimeOfDay         -> the part of the day with the most focus

import { THEMES, type Session, type Theme } from '../../models/session'
import { capitalise, wholeMinutes } from './format'

interface ThemeRank {
  theme: Theme
  count: number
  rank: number
}

export function rankThemes(sessions: Session[]): ThemeRank[] {
  const counts = new Map<Theme, number>()
  for (const session of sessions) {
    if (session.total_focus_seconds > 0) {
      counts.set(session.theme, (counts.get(session.theme) ?? 0) + 1)
    }
  }

  const usedThemes = THEMES.map((theme) => ({
    theme,
    count: counts.get(theme) ?? 0,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)

  let rank = 0
  return usedThemes.map(({ theme, count }, index) => {
    if (count !== usedThemes[index - 1]?.count) rank = index + 1
    return { theme, count, rank }
  })
}

export interface DayFocus {
  date: Date // local midnight
  minutes: number
  isFuture: boolean // later this week, so nothing to show yet
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'
const TIMES_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'night']

// Local midnight `daysAgo` days before `now`. Building the date from its
// parts keeps daylight-saving changes from shifting the day.
function startOfDay(now: Date, daysAgo = 0): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo)
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function secondsByDay(sessions: Session[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const session of sessions) {
    const key = dayKey(new Date(session.started_at))
    totals.set(key, (totals.get(key) ?? 0) + session.total_focus_seconds)
  }
  return totals
}

// Monday of the week containing `now` (getDay() is 0 on Sunday)
export function startOfWeek(now: Date): Date {
  return startOfDay(now, (now.getDay() + 6) % 7)
}

// `days` days in a row from `firstDay`, with 0 for days without focus
function focusByDay(
  sessions: Session[],
  firstDay: Date,
  days: number,
  now: Date,
): DayFocus[] {
  const totals = secondsByDay(sessions)
  const today = startOfDay(now).getTime()
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(
      firstDay.getFullYear(),
      firstDay.getMonth(),
      firstDay.getDate() + index,
    )
    const seconds = totals.get(dayKey(date)) ?? 0
    return {
      date,
      minutes: Math.floor(seconds / 60),
      isFuture: date.getTime() > today,
    }
  })
}

// Oldest day first, today last
export function dailyFocusMinutes(
  sessions: Session[],
  days: number,
  now: Date,
): DayFocus[] {
  return focusByDay(sessions, startOfDay(now, days - 1), days, now)
}

// Monday to Sunday of this week, including days still to come
export function weekFocusMinutes(sessions: Session[], now: Date): DayFocus[] {
  return focusByDay(sessions, startOfWeek(now), 7, now)
}

export function currentStreak(sessions: Session[], now: Date): number {
  const totals = secondsByDay(sessions)
  const hasFocus = (daysAgo: number) =>
    (totals.get(dayKey(startOfDay(now, daysAgo))) ?? 0) > 0

  // No focus yet today doesn't break the streak until the day is over
  let daysAgo = hasFocus(0) ? 0 : 1
  let streak = 0
  while (hasFocus(daysAgo)) {
    streak++
    daysAgo++
  }
  return streak
}

export function focusSecondsSince(
  sessions: Session[],
  since: Date,
  before?: Date,
): number {
  return sessions
    .filter((session) => {
      const start = new Date(session.started_at)
      return start >= since && (!before || start < before)
    })
    .reduce((total, session) => total + session.total_focus_seconds, 0)
}

export function averageSessionMinutes(sessions: Session[]): number {
  const focused = sessions.filter((session) => session.total_focus_seconds > 0)
  if (focused.length === 0) return 0
  const total = focused.reduce((sum, s) => sum + s.total_focus_seconds, 0)
  return wholeMinutes(total / focused.length)
}

interface RatingRank {
  key: string
  name: string
  theme: Theme
  imageUrl: string | null
  average: number
  count: number
}

function isRated(session: Session): session is Session & { rating: number } {
  return session.rating !== null
}

// null when nothing is rated yet
export function averageRating(sessions: Session[]): number | null {
  const rated = sessions.filter(isRated)
  if (rated.length === 0) return null
  return rated.reduce((sum, { rating }) => sum + rating, 0) / rated.length
}

// A deleted flow has no id left, so its sessions are matched by name
function ratingKey(session: Session): string {
  if (session.flow_id !== null) return `flow-${session.flow_id}`
  if (session.flow_name !== null) return `name-${session.flow_name}`
  return `theme-${session.theme}`
}

// Sessions started without a flow are grouped by theme. The latest session's
// name and picture stand for its group, as a flow's can change. A tie goes to
// the one with more ratings.
export function rankRatings(sessions: Session[]): RatingRank[] {
  const groups = new Map<string, Session[]>()
  for (const session of sessions.filter(isRated)) {
    const key = ratingKey(session)
    groups.set(key, [...(groups.get(key) ?? []), session])
  }
  return Array.from(groups, ([key, group]) => {
    const latest = group.reduce((a, b) =>
      Date.parse(b.started_at) > Date.parse(a.started_at) ? b : a,
    )
    return {
      key,
      name: latest.flow_name ?? `${capitalise(latest.theme)} focus`,
      theme: latest.theme,
      imageUrl: latest.image_url,
      average: averageRating(group) ?? 0,
      count: group.length,
    }
  }).sort((a, b) => b.average - a.average || b.count - a.count)
}

function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'night'
}

// null when there's no focus time yet. A tie goes to the earlier part
// of the day, so the answer doesn't depend on session order.
export function bestTimeOfDay(sessions: Session[]): TimeOfDay | null {
  const totals = new Map<TimeOfDay, number>()
  for (const session of sessions) {
    const part = timeOfDay(new Date(session.started_at).getHours())
    totals.set(part, (totals.get(part) ?? 0) + session.total_focus_seconds)
  }
  let best: TimeOfDay | null = null
  let bestSeconds = 0
  for (const part of TIMES_OF_DAY) {
    const seconds = totals.get(part) ?? 0
    if (seconds > bestSeconds) {
      best = part
      bestSeconds = seconds
    }
  }
  return best
}
