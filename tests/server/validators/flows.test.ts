import { describe, expect, it } from 'vitest'
import { parseFlowUpdate, parseNewFlow } from '../../../server/validators/flows'

const VALID = {
  name: 'Morning writing',
  focus_minutes: 40,
  break_minutes: 8,
  theme: 'ocean',
}

describe('parseNewFlow', () => {
  it('trims the name and ignores fields people may not set', () => {
    const body = {
      ...VALID,
      name: '  Morning writing ',
      id: 9,
      user_id: 'auth0|bob',
      visibility: 'public',
    }

    expect(parseNewFlow(body)).toEqual(VALID)
  })

  it('accepts lengths in tenths of a minute, down to 0.1', () => {
    const quick = { ...VALID, focus_minutes: 0.1, break_minutes: 2.5 }
    expect(parseNewFlow(quick)).toEqual(quick)
  })

  it.each(['name', 'focus_minutes', 'break_minutes', 'theme'])(
    'needs %s',
    (field) => {
      expect(parseNewFlow({ ...VALID, [field]: undefined })).toBeNull()
      const missing = Object.entries(VALID).filter(([key]) => key !== field)
      expect(parseNewFlow(Object.fromEntries(missing))).toBeNull()
    },
  )

  it.each([
    ['a blank name', { name: '   ' }],
    ['a name that is too long', { name: 'a'.repeat(61) }],
    ['a name that is not text', { name: 5 }],
    ['no focus time', { focus_minutes: 0 }],
    ['too much focus time', { focus_minutes: 181 }],
    ['less than a tenth of a minute', { focus_minutes: 0.05 }],
    ['a length finer than tenths', { break_minutes: 1.25 }],
    ['a break that is too long', { break_minutes: 61 }],
    ['an unknown theme', { theme: 'space' }],
    ['a picture that is not a link', { image_url: 'javascript:alert(1)' }],
    ['music that is not a link', { audio_url: 5 }],
  ])('rejects %s', (_, change) => {
    expect(parseNewFlow({ ...VALID, ...change })).toBeNull()
  })

  it.each([null, undefined, 'text', []])('rejects %j as a body', (body) => {
    expect(parseNewFlow(body)).toBeNull()
  })
})

describe('parseFlowUpdate', () => {
  it('keeps only the fields given', () => {
    expect(parseFlowUpdate({ name: ' Evening ' })).toEqual({ name: 'Evening' })
    expect(parseFlowUpdate({ break_minutes: 60 })).toEqual({
      break_minutes: 60,
    })
  })

  it('rejects an update with nothing it may change', () => {
    expect(parseFlowUpdate({})).toBeNull()
    expect(parseFlowUpdate({ visibility: 'public' })).toBeNull()
  })

  it('rejects the whole update when one field is invalid', () => {
    expect(parseFlowUpdate({ name: 'Fine', theme: 'space' })).toBeNull()
    expect(parseFlowUpdate(null)).toBeNull()
  })
})
