import { describe, expect, it } from 'vitest'
import { getPhaseCopy, getPhaseName } from '../../../client/lib/phaseCopy'
import { startSession } from '../../../client/lib/timer'

const focus = startSession(1, 25, 5, 0)

describe('getPhaseCopy', () => {
  it('encourages focus while running', () => {
    expect(getPhaseCopy(focus)).toMatchObject({
      label: 'TIME TO FOCUS',
      title: 'Just this moment.',
      caption: 'Interval 01',
    })
  })

  it('changes the words while paused', () => {
    expect(
      getPhaseCopy({ ...focus, paused: true, intervals: 1 }),
    ).toMatchObject({
      label: 'TAKE YOUR TIME',
      caption: 'Interval 02 · Paused',
    })
  })

  it('shows break words during a break', () => {
    const copy = getPhaseCopy({ ...focus, phase: 'break', intervals: 1 })
    expect(copy.label).toBe('ROOM TO RESET')
    expect(copy.caption).toBe('Break · Interval 01')
  })

  it('invites the next interval when ready', () => {
    const copy = getPhaseCopy({ ...focus, phase: 'ready' })
    expect(copy.title).toBe('Well done.')
    expect(copy.label).toBeUndefined()
  })
})

describe('getPhaseName', () => {
  it('names each phase for the tab title', () => {
    expect(getPhaseName(focus)).toBe('Focus')
    expect(getPhaseName({ ...focus, phase: 'break' })).toBe('Breathe')
    expect(getPhaseName({ ...focus, phase: 'ready' })).toBe('Ready')
  })
})
