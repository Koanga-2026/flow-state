import {
  MAX_BREAK_MINUTES,
  MAX_FOCUS_MINUTES,
  MAX_RATING,
  MAX_REFLECTION_LENGTH,
  THEMES,
} from '../../models/session'
import type { SessionData, SessionUpdate, Theme } from '../../models/session'

// Pseudocode:
//   parseId           -> turn "12" into 12, anything else into null
//   numbers and links the database cannot store are refused
//   parseNewSession   -> check focus/break are whole numbers in range,
//                        theme is a known theme (default forest),
//                        image/music links are http(s) URLs or missing,
//                        the flow's id is a whole number or missing;
//                        return clean data, or null if anything is wrong
//   parseSessionUpdate -> keep only the fields a PATCH may change,
//                        check each one, null if none given or any invalid

// What Postgres can store: anything bigger is an error there, not just a
// "not found"
const LARGEST_INTEGER = 2_147_483_647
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

// What toISOString() gives, e.g. 2026-11-25T03:00:00.000Z. Date.parse alone
// takes almost anything: it reads "banana 5" as May 2001.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

function isRealTime(value: string) {
  return !Number.isNaN(Date.parse(value))
}

function isOptionalTimestamp(value: unknown) {
  return (
    value === null ||
    (typeof value === 'string' && ISO_TIME.test(value) && isRealTime(value))
  )
}

export function parseNewSession(body: unknown): SessionData | null {
  if (!isObject(body)) return null
  const { focus_minutes, break_minutes, image_url, audio_url, flow_id } = body
  const theme = body.theme ?? 'forest'

  if (!isWholeNumberBetween(focus_minutes, 1, MAX_FOCUS_MINUTES)) return null
  if (!isWholeNumberBetween(break_minutes, 1, MAX_BREAK_MINUTES)) return null
  if (!isTheme(theme)) return null
  if (!isOptionalUrl(image_url) || !isOptionalUrl(audio_url)) return null
  const hasFlow = flow_id !== undefined && flow_id !== null
  if (hasFlow && !isWholeNumberBetween(flow_id, 1, LARGEST_INTEGER)) return null

  return {
    focus_minutes: focus_minutes as number,
    break_minutes: break_minutes as number,
    theme,
    image_url: (image_url as string | undefined) ?? null,
    audio_url: (audio_url as string | undefined) ?? null,
    ...(hasFlow ? { flow_id: flow_id as number } : {}),
  }
}

const updateCheckers: Record<keyof SessionUpdate, (value: unknown) => boolean> =
  {
    intervals_completed: (value) =>
      isWholeNumberBetween(value, 0, LARGEST_INTEGER),
    total_focus_seconds: (value) =>
      isWholeNumberBetween(value, 0, LARGEST_INTEGER),
    ended_at: isOptionalTimestamp,
    image_url: isOptionalUrl,
    audio_url: isOptionalUrl,
    rating: (value) => isWholeNumberBetween(value, 1, MAX_RATING),
    reflection: (value) =>
      value === null ||
      (typeof value === 'string' &&
        value.trim().length > 0 &&
        value.length <= MAX_REFLECTION_LENGTH),
  }

export function parseSessionUpdate(body: unknown): SessionUpdate | null {
  if (!isObject(body)) return null
  const fields = Object.keys(updateCheckers).filter(
    (field) => field in body,
  ) as (keyof SessionUpdate)[]

  if (fields.length === 0) return null
  if (!fields.every((field) => updateCheckers[field](body[field]))) return null

  return Object.fromEntries(
    fields.map((field) => [field, body[field]]),
  ) as SessionUpdate
}
