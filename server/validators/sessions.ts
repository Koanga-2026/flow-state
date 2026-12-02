import {
  MAX_BREAK_MINUTES,
  MAX_FOCUS_MINUTES,
  MAX_RATING,
  MAX_REFLECTION_LENGTH,
  MIN_LENGTH_MINUTES,
} from '../../models/session'
import type { SessionData, SessionUpdate } from '../../models/session'
import {
  isObject,
  isOptionalUrl,
  isTheme,
  isLengthBetween,
  isWholeNumberBetween,
  LARGEST_INTEGER,
} from './common'

// Pseudocode:
//   parseNewSession   -> check focus/break are in range, in tenths of a minute,
//                        theme is a known theme (default forest),
//                        image/music links are http(s) URLs or missing,
//                        the flow's id is a whole number or missing;
//                        return clean data, or null if anything is wrong
//   parseSessionUpdate -> keep only the fields a PATCH may change,
//                        check each one, null if none given or any invalid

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

  if (!isLengthBetween(focus_minutes, MIN_LENGTH_MINUTES, MAX_FOCUS_MINUTES))
    return null
  if (!isLengthBetween(break_minutes, MIN_LENGTH_MINUTES, MAX_BREAK_MINUTES))
    return null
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
