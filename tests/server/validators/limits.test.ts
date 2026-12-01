// What the live database, Postgres, cannot store. SQLite, which development
// and tests use, stores anything.
//
// it.fails marks a bug: the test says what should happen, and turns red once
// the bug is fixed, so the ".fails" can be removed.

import { describe, expect, it } from 'vitest'
import {
  parseId,
  parseNewSession,
  parseSessionUpdate,
} from '../../../server/validators/sessions'

const LARGEST_INTEGER = 2_147_483_647
const LONGEST_LINK = 255 // sessions.image_url and audio_url

const session = { focus_minutes: 25, break_minutes: 5, theme: 'lofi' }

function linkOf(length: number) {
  return 'https://a.example/'.padEnd(length, 'x')
}

describe('the largest values that fit', () => {
  it('are accepted', () => {
    const image_url = linkOf(LONGEST_LINK)

    expect(parseId(String(LARGEST_INTEGER))).toBe(LARGEST_INTEGER)
    expect(
      parseSessionUpdate({ total_focus_seconds: LARGEST_INTEGER }),
    ).not.toBeNull()
    expect(parseNewSession({ ...session, image_url })).toMatchObject({
      image_url,
    })
  })
})

// BUG: these should be answered with a 400 or 404, but reach the database
describe('values that do not fit', () => {
  it.fails('are refused as an id', () => {
    expect(parseId(String(LARGEST_INTEGER + 1))).toBeNull()
  })

  it.fails.each(['total_focus_seconds', 'intervals_completed'])(
    'are refused as %s',
    (field) => {
      expect(parseSessionUpdate({ [field]: LARGEST_INTEGER + 1 })).toBeNull()
    },
  )

  it.fails.each(['image_url', 'audio_url'])('are refused as %s', (field) => {
    const body = { ...session, [field]: linkOf(LONGEST_LINK + 1) }

    expect(parseNewSession(body)).toBeNull()
  })
})

describe('an end time', () => {
  it.each(['2026-11-25T03:00:00.000Z', '2026-11-25T03:00:00Z'])(
    'can be %j',
    (ended_at) => {
      expect(parseSessionUpdate({ ended_at })).toEqual({ ended_at })
    },
  )

  it.each([
    'banana 5',
    '1',
    '',
    '2026-11-25',
    '2026-13-45T99:00:00.000Z',
    ' 2026-11-25T03:00:00.000Z',
  ])('cannot be %j', (ended_at) => {
    expect(parseSessionUpdate({ ended_at })).toBeNull()
  })
})
