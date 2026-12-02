import { THEMES } from '../../models/session'
import type { Theme } from '../../models/session'

// Pseudocode:
//   checks shared by the session, flow and profile validators
//   parseId              -> turn "12" into 12, anything else into null
//   isObject             -> a plain object, not null or a list
//   isWholeNumberBetween -> a whole number from min to max
//   isLengthBetween      -> minutes in tenths (0.1, 2.5, 25) from min to max
//   isTheme              -> one of the app's themes
//   isHttpUrl            -> an http or https link
//   isOptionalUrl        -> missing, or a link short enough to store
//   numbers and links the database cannot store are refused

// What Postgres can store: anything bigger is an error there, not just a
// "not found"
export const LARGEST_INTEGER = 2_147_483_647
const LONGEST_LINK = 255

export function parseId(value: string): number | null {
  const id = Number(value)
  return isWholeNumberBetween(id, 1, LARGEST_INTEGER) ? id : null
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isWholeNumberBetween(value: unknown, min: number, max: number) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  )
}

// Timer lengths may be part of a minute, but only in tenths, so a typo
// like 0.123 is refused rather than saved
export function isLengthBetween(value: unknown, min: number, max: number) {
  if (typeof value !== 'number' || value < min || value > max) return false
  const tenths = value * 10
  return Math.abs(tenths - Math.round(tenths)) < 1e-9
}

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme)
}

export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function isOptionalUrl(value: unknown) {
  if (value === undefined || value === null) return true
  return isHttpUrl(value) && value.length <= LONGEST_LINK
}
