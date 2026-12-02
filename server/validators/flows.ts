import { MAX_FLOW_NAME_LENGTH } from '../../models/flow'
import type { FlowData, FlowUpdate } from '../../models/flow'
import {
  MAX_BREAK_MINUTES,
  MAX_FOCUS_MINUTES,
  MIN_LENGTH_MINUTES,
} from '../../models/session'
import { isObject, isOptionalUrl, isTheme, isLengthBetween } from './common'

// Pseudocode:
//   parseNewFlow    -> the name, lengths and theme must be given, and
//                      everything must be valid;
//                      return clean data, or null if anything is wrong
//   parseFlowUpdate -> keep only the fields a PATCH may change,
//                      check each one, null if none given or any invalid
//   the route checks that picture and music links are the user's uploads
//   both trim the name, and ignore anything else that was sent (such as
//   the owner, or private/public)

const REQUIRED = ['name', 'focus_minutes', 'break_minutes', 'theme'] as const

const fieldCheckers: Record<keyof FlowData, (value: unknown) => boolean> = {
  name: isFlowName,
  focus_minutes: (value) =>
    isLengthBetween(value, MIN_LENGTH_MINUTES, MAX_FOCUS_MINUTES),
  break_minutes: (value) =>
    isLengthBetween(value, MIN_LENGTH_MINUTES, MAX_BREAK_MINUTES),
  theme: isTheme,
  image_url: isOptionalUrl,
  audio_url: isOptionalUrl,
}
const FIELDS = Object.keys(fieldCheckers) as (keyof FlowData)[]

function isFlowName(value: unknown) {
  if (typeof value !== 'string') return false
  const { length } = value.trim()
  return length > 0 && length <= MAX_FLOW_NAME_LENGTH
}

export function parseFlowUpdate(body: unknown): FlowUpdate | null {
  if (!isObject(body)) return null
  const fields = FIELDS.filter((field) => field in body)

  if (fields.length === 0) return null
  if (!fields.every((field) => fieldCheckers[field](body[field]))) return null

  const changes = Object.fromEntries(
    fields.map((field) => [field, body[field]]),
  ) as FlowUpdate
  if (changes.name !== undefined) changes.name = changes.name.trim()
  return changes
}

export function parseNewFlow(body: unknown): FlowData | null {
  if (!isObject(body)) return null
  if (!REQUIRED.every((field) => field in body)) return null
  return parseFlowUpdate(body) as FlowData | null
}
