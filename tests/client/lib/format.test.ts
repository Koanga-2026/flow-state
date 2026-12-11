import { describe, expect, it } from 'vitest'
import {
  capitalise,
  formatDuration,
  formatShortLength,
  formatStartedAt,
  formatStartTime,
  formatTime,
  pluraliseDays,
  pluraliseIntervals,
  wholeMinutes,
} from '../../../client/lib/format'

describe('formatDuration', () => {
  it('shows whole minutes under an hour', () => {
    expect(formatDuration(0)).toBe('0 min')
    expect(formatDuration(2759)).toBe('45 min')
    expect(formatDuration(3599)).toBe('59 min')
  })

  it('shows hours to one decimal place from an hour up', () => {
    expect(formatDuration(3600)).toBe('1 h')
    expect(formatDuration(6600)).toBe('1.8 h')
    expect(formatDuration(23400)).toBe('6.5 h')
  })
})

describe('formatShortLength', () => {
  it('shows seconds under a minute, so a quick session is not "0 min"', () => {
    expect(formatShortLength(6)).toBe('6 sec')
    expect(formatShortLength(59.6)).toBe('60 sec')
  })

  it('shows whole minutes from a minute up, and for nothing at all', () => {
    expect(formatShortLength(0)).toBe('0 min')
    expect(formatShortLength(60)).toBe('1 min')
    expect(formatShortLength(1530)).toBe('25 min')
  })
})

describe('pluraliseDays', () => {
  it('uses "day" for one and "days" otherwise', () => {
    expect(pluraliseDays(0)).toBe('0 days')
    expect(pluraliseDays(1)).toBe('1 day')
    expect(pluraliseDays(5)).toBe('5 days')
  })
})

describe('capitalise', () => {
  it('upper-cases the first letter', () => {
    expect(capitalise('forest')).toBe('Forest')
    expect(capitalise('')).toBe('')
  })
})

describe('formatTime', () => {
  it.each([
    [0, '00:00'],
    [0.2, '00:01'],
    [59, '00:59'],
    [60.1, '01:01'],
    [1500, '25:00'],
    [10800, '180:00'],
  ])('shows %d seconds as %s', (seconds, expected) => {
    expect(formatTime(seconds)).toBe(expected)
  })
})

describe('wholeMinutes', () => {
  it('rounds down', () => {
    expect(wholeMinutes(3599)).toBe(59)
    expect(wholeMinutes(59)).toBe(0)
  })
})

describe('pluraliseIntervals', () => {
  it('uses the singular only for one', () => {
    expect(pluraliseIntervals(0)).toBe('0 completed intervals')
    expect(pluraliseIntervals(1)).toBe('1 completed interval')
    expect(pluraliseIntervals(2)).toBe('2 completed intervals')
  })
})

describe('formatStartedAt', () => {
  it('shows the month, day and time in the viewer’s time zone', () => {
    // Built from local time so the test passes in any time zone
    const started = new Date(2026, 10, 20, 9, 5).toISOString()

    expect(formatStartedAt(started)).toMatch(/Nov/)
    expect(formatStartedAt(started)).toMatch(/20/)
    expect(formatStartedAt(started)).toMatch(/9:05/)
  })

  it('matches how the browser writes the same date and time', () => {
    const options = {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    } as const
    for (let hour = 0; hour < 48; hour += 5) {
      const started = new Date(2026, 0, 31, hour, 7)
      expect(formatStartedAt(started.toISOString())).toBe(
        started.toLocaleString([], options),
      )
    }
  })

  it('does not stop the page over a broken date', () => {
    expect(formatStartedAt('not a date')).toBe('Invalid Date')
  })
})

describe('formatStartTime', () => {
  it('shows only the time, as the browser writes it', () => {
    for (let hour = 0; hour < 24; hour += 5) {
      const started = new Date(2026, 0, 31, hour, 7)
      expect(formatStartTime(started.toISOString())).toBe(
        started.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      )
    }
    expect(formatStartTime('not a date')).toBe('Invalid Date')
  })
})
