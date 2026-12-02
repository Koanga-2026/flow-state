import { describe, expect, it } from 'vitest'
import { makeSession } from '../../helpers/fixtures'
import {
  isAbandoned,
  sessionName,
  sessionsByDay,
} from '../../../client/lib/history'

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

describe('sessionsByDay', () => {
  it('drops abandoned sessions and keeps sessions with matching start times in order', () => {
    const sessions = [makeSession({ id: 4 }), abandoned, makeSession({ id: 1 })]

    expect(sessionsByDay(sessions)[0].sessions.map(({ id }) => id)).toEqual([
      4, 1,
    ])
  })

  it('groups all saved flows by local start day and sorts newest first', () => {
    const older = makeSession({
      id: 20,
      started_at: new Date(2026, 10, 19, 23, 59).toISOString(),
    })
    const newer = Array.from({ length: 7 }, (_, hour) =>
      makeSession({
        id: hour + 10,
        started_at: new Date(2026, 10, 20, hour).toISOString(),
      }),
    )

    const days = sessionsByDay([older, abandoned, ...newer])

    expect(days.map(({ date }) => date.getDate())).toEqual([20, 19])
    expect(days.map(({ sessions }) => sessions.map(({ id }) => id))).toEqual([
      [16, 15, 14, 13, 12, 11, 10],
      [20],
    ])
  })
})

describe('sessionName', () => {
  it("uses the flow's name, or else the theme's", () => {
    expect(sessionName(makeSession({ flow_name: 'My beach' }))).toBe('My beach')
    expect(sessionName(makeSession({ theme: 'dusk' }))).toBe('Dusk focus')
  })
})
