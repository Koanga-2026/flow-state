import { describe, expect, it } from 'vitest'
import { isHttpUrl, parseId } from '../../../server/validators/common'
import {
  parseNewSession,
  parseSessionUpdate,
} from '../../../server/validators/sessions'

describe('parseId', () => {
  it('accepts positive whole numbers', () => {
    expect(parseId('12')).toBe(12)
  })

  it.each(['0', '-1', '1.5', 'abc', ''])('rejects %j', (value) => {
    expect(parseId(value)).toBeNull()
  })
})

describe('isHttpUrl', () => {
  it('accepts http and https links', () => {
    expect(isHttpUrl('https://example.com/a.jpg')).toBe(true)
    expect(isHttpUrl('http://example.com/a.mp3')).toBe(true)
  })

  it('rejects other schemes and non-links', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('not a url')).toBe(false)
    expect(isHttpUrl(42)).toBe(false)
  })
})

describe('parseNewSession', () => {
  it('returns clean data with defaults filled in', () => {
    expect(parseNewSession({ focus_minutes: 25, break_minutes: 5 })).toEqual({
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'forest',
      image_url: null,
      audio_url: null,
    })
  })

  it('ignores fields a client should not set', () => {
    const data = parseNewSession({
      focus_minutes: 25,
      break_minutes: 5,
      ended_at: '2026-01-01T00:00:00.000Z',
    })

    expect(data).not.toHaveProperty('ended_at')
  })

  it('accepts the shortest allowed lengths, a tenth of a minute', () => {
    expect(
      parseNewSession({ focus_minutes: 0.1, break_minutes: 0.1 }),
    ).toMatchObject({ focus_minutes: 0.1, break_minutes: 0.1 })
  })

  it('accepts the largest allowed lengths', () => {
    expect(
      parseNewSession({ focus_minutes: 180, break_minutes: 60 }),
    ).not.toBeNull()
  })

  it.each([
    null,
    [],
    'text',
    { focus_minutes: 0, break_minutes: 5 },
    { focus_minutes: 25.55, break_minutes: 5 },
    { focus_minutes: 0.05, break_minutes: 5 },
    { focus_minutes: '25', break_minutes: 5 },
    { focus_minutes: 25, break_minutes: 0 },
    { focus_minutes: 25, break_minutes: 5, theme: 'space' },
    { focus_minutes: 25, break_minutes: 5, audio_url: 'ftp://x.com/a.mp3' },
  ])('rejects %j', (body) => {
    expect(parseNewSession(body)).toBeNull()
  })
})

describe('parseNewSession with a flow', () => {
  const body = { focus_minutes: 25, break_minutes: 5, theme: 'lofi' }

  it('keeps the flow id, and leaves it out when there is none', () => {
    expect(parseNewSession({ ...body, flow_id: 4 })).toMatchObject({
      flow_id: 4,
    })
    expect(parseNewSession(body)).not.toHaveProperty('flow_id')
  })

  it('never takes a flow name from the client', () => {
    expect(
      parseNewSession({ ...body, flow_id: 4, flow_name: 'Fake' }),
    ).not.toHaveProperty('flow_name')
  })

  it.each([0, -1, 1.5, '4', {}])('rejects %j as a flow id', (flow_id) => {
    expect(parseNewSession({ ...body, flow_id })).toBeNull()
  })
})

describe('parseSessionUpdate', () => {
  it.each([1, 3, 5])('accepts a rating of %i', (rating) => {
    expect(parseSessionUpdate({ rating })).toEqual({ rating })
  })

  it.each([0, 6, 2.5, '4', null])('rejects %j as a rating', (rating) => {
    expect(parseSessionUpdate({ rating })).toBeNull()
  })

  it('keeps only the fields a PATCH may change', () => {
    expect(
      parseSessionUpdate({
        intervals_completed: 2,
        total_focus_seconds: 3000,
        focus_minutes: 99,
      }),
    ).toEqual({ intervals_completed: 2, total_focus_seconds: 3000 })
  })

  it('allows clearing the end time and links with null', () => {
    expect(
      parseSessionUpdate({ ended_at: null, image_url: null, audio_url: null }),
    ).toEqual({ ended_at: null, image_url: null, audio_url: null })
  })

  it.each([
    {},
    { focus_minutes: 10 },
    { intervals_completed: -1 },
    { total_focus_seconds: '60' },
    { ended_at: 'yesterday-ish' },
    { image_url: 'not a url' },
  ])('rejects %j', (body) => {
    expect(parseSessionUpdate(body)).toBeNull()
  })
})
