import { describe, expect, it } from 'vitest'
import {
  capitalise,
  formatStartedAt,
  formatTime,
  pluraliseIntervals,
  wholeMinutes,
} from './format'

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
  it('includes the month and day', () => {
    expect(formatStartedAt('2026-11-20T12:00:00.000Z')).toMatch(/Nov/)
    expect(formatStartedAt('2026-11-20T12:00:00.000Z')).toMatch(/20/)
  })
})
