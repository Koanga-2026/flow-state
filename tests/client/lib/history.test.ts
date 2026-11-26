import { describe, expect, it } from 'vitest'
import { makeSession } from '../../helpers/fixtures'
import { isAbandoned, visibleSessions } from '../../../client/lib/history'

const abandoned = makeSession({
  id: 3,
  ended_at: null,
  total_focus_seconds: 0,
})

describe('isAbandoned', () => {
  it('is true for an unfinished session with no focus time', () => {
    expect(isAbandoned(abandoned)).toBe(true)
  })

  it('is false for the session that is running now', () => {
    expect(isAbandoned(abandoned, 3)).toBe(false)
  })

  it('is false once some focus time is saved', () => {
    expect(isAbandoned({ ...abandoned, total_focus_seconds: 60 })).toBe(false)
  })

  it('is false for a finished session, even with no focus time', () => {
    expect(
      isAbandoned({ ...abandoned, ended_at: '2026-11-20T10:00:00.000Z' }),
    ).toBe(false)
  })
})

describe('visibleSessions', () => {
  it('shows only the latest five flows after filtering abandoned sessions', () => {
    const sessions = [
      abandoned,
      ...Array.from({ length: 7 }, (_, index) =>
        makeSession({ id: 10 - index }),
      ),
    ]
    expect(visibleSessions(sessions).map((session) => session.id)).toEqual([
      10, 9, 8, 7, 6,
    ])
  })

  it('drops abandoned sessions and keeps the rest in order', () => {
    const sessions = [makeSession({ id: 4 }), abandoned, makeSession({ id: 1 })]

    expect(visibleSessions(sessions).map((session) => session.id)).toEqual([
      4, 1,
    ])
  })
})
