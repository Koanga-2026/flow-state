// @vitest-environment jsdom
// Pseudocode:
//   run the real app with the real audio code, in a stand-in browser that
//   only lets a page make noise when a real one would
//   -> check what a person can hear at each moment of a session

import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../client/App'
import { SESSION_STORAGE_KEY } from '../../client/lib/activeSessionStorage'
import { startSession } from '../../client/lib/timer'
import { WELCOME_STORAGE_KEY } from '../../client/lib/welcomeStorage'
import type { Flow } from '../../models/flow'
import { resetAuth, signIn } from '../helpers/fakeAuth0'
import { fakeBrowserSound } from '../helpers/fakeBrowserSound'
import type { SoundRule } from '../helpers/fakeBrowserSound'
import { makeFlow, makeSession } from '../helpers/fixtures'
import { START_BUTTON } from '../helpers/labels'
import { mockFetch } from '../helpers/mockFetch'
import { renderWithQuery } from '../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../helpers/fakeAuth0'))

const BREAK_MUSIC = 'https://media.example.test/break.mp3'
const OWN_MUSIC = 'https://media.example.test/mine.mp3'
const FOCUS = 'focus music'
const BREATHING = 'breathing'
const TICK_HZ = 880
const CHIME_HZ = [523.25, 659.25, 783.99]

let browser: ReturnType<typeof fakeBrowserSound>

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('VITE_BREAK_TRACK_URL', BREAK_MUSIC)
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  resetAuth()
})

afterEach(() => {
  browser.remove()
  resetAuth()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

// In steps as short as the app's clock, so it redraws as it would for real
async function pass(seconds: number) {
  for (let step = 0; step < seconds * 4; step++) {
    await act(() => vi.advanceTimersByTimeAsync(250))
  }
}

function toast() {
  return document.querySelector('#toast')?.textContent
}

function chimes() {
  return browser.notes().filter((note) => CHIME_HZ.includes(note))
}

async function press(name: string | RegExp) {
  const button = screen.getByRole('button', { name })
  browser.click(() => fireEvent.click(button))
  await pass(0.5)
}

function fakeServer(flow: Partial<Flow> = {}) {
  const lengths = { focus_minutes: 1, break_minutes: 1 }
  return mockFetch((url, init) => {
    if (url === '/api/v1/flows') {
      return { body: [makeFlow({ ...lengths, ...flow })] }
    }
    if (init.method === 'POST') {
      return { status: 201, body: makeSession({ id: 9, ended_at: null }) }
    }
    return init.method === 'PATCH' ? { status: 204 } : { body: {} }
  })
}

// One minute of focus and of break, from the Session page. It comes back
// half a second into the focus.
async function startMinute(
  rule: SoundRule,
  { isGuest = false, isImpatient = false } = {},
) {
  browser = fakeBrowserSound(rule)
  if (!isGuest) signIn()
  fakeServer()
  const view = renderWithQuery(<App />)
  await pass(0.5)
  for (const label of [/Focus time/, /Break time/]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: '1' } })
  }
  if (!isImpatient) {
    await press(START_BUTTON)
    return view
  }
  // Pauses as soon as the button is there, before any sound has started
  const begin = screen.getByRole('button', { name: START_BUTTON })
  browser.click(() => fireEvent.click(begin))
  await act(() => vi.advanceTimersByTimeAsync(10))
  const pause = screen.getByRole('button', { name: 'Pause session' })
  browser.click(() => fireEvent.click(pause))
  await pass(0.5)
  return view
}

// The same, from a saved flow, which starts with its own click
async function startFlow(
  rule: SoundRule,
  flow: Partial<Flow>,
  prepared = fakeBrowserSound(rule),
) {
  browser = prepared
  signIn()
  fakeServer(flow)
  window.history.replaceState(null, '', '/#flows')
  renderWithQuery(<App />)
  await pass(0.5)
  await press(/^Use /)
}

describe.each<SoundRule>(['page', 'player'])(
  'focus sound, allowed by the %s rule',
  (rule) => {
    it('plays focus music from the Begin click', async () => {
      await startMinute(rule)

      expect(browser.heard()).toEqual([FOCUS])
      expect(screen.queryByText(/Sound is off/)).not.toBeInTheDocument()
    })

    it('goes quiet when paused, and comes back on Resume', async () => {
      await startMinute(rule)
      await press('Pause session')
      await pass(2)
      expect(browser.heard()).toEqual([])

      await press('Resume session')
      expect(browser.heard()).toEqual([FOCUS])
    })

    it('goes quiet when the session is finished', async () => {
      await startMinute(rule)
      await press('Finish session')
      await pass(2)

      expect(browser.heard()).toEqual([])
    })

    it('ticks once a second for the last ten seconds', async () => {
      await startMinute(rule)
      await pass(48)
      expect(browser.notes(TICK_HZ)).toHaveLength(0)

      await pass(14)
      expect(browser.notes(TICK_HZ)).toHaveLength(10)
    })

    it('chimes and stops when focus ends', async () => {
      await startMinute(rule)
      expect(chimes()).toEqual([])
      await pass(63)

      expect(screen.getByText('ROOM TO RESET')).toBeInTheDocument()
      expect(chimes()).toEqual(CHIME_HZ)
      expect(browser.heard()).not.toContain(FOCUS)
    })

    it('plays focus music again, and nothing else, after a break', async () => {
      await startMinute(rule)
      await pass(123)
      expect(browser.heard()).toEqual([])

      await press(/Start interval/)
      expect(browser.heard()).toEqual([FOCUS])
    })

    it("loops a flow's own music in place of focus music", async () => {
      await startFlow(rule, { audio_url: OWN_MUSIC })

      expect(browser.heard()).toEqual([OWN_MUSIC])
    })

    it("moves from a flow's own music to break music and breathing", async () => {
      await startFlow(rule, { audio_url: OWN_MUSIC })
      await pass(63)

      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
    })

    it("says when a flow's own music cannot load", async () => {
      browser = fakeBrowserSound(rule)
      browser.break(OWN_MUSIC)
      await startFlow(rule, { audio_url: OWN_MUSIC }, browser)

      expect(toast()).toBe('The music could not load.')
      expect(screen.getByRole('timer')).toBeInTheDocument()
    })
  },
)

// Break sound starts by itself, with no click at that moment
describe.each<SoundRule>(['page', 'player'])(
  'break sound, allowed by the %s rule',
  (rule) => {
    it('plays break music and breathing when focus ends', async () => {
      await startMinute(rule)
      await pass(63)

      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
      expect(toast()).toBe('')
    })

    it('keeps break music but ends breathing for the countdown', async () => {
      await startMinute(rule)
      await pass(114)

      expect(browser.heard()).toEqual([BREAK_MUSIC])
      expect(browser.notes(TICK_HZ).length).toBeGreaterThan(10)
    })

    it('chimes and goes quiet when the break ends', async () => {
      await startMinute(rule)
      await pass(123)

      expect(chimes()).toEqual([...CHIME_HZ, ...CHIME_HZ])
      expect(browser.heard()).toEqual([])
    })

    it('cannot be heard before the break', async () => {
      await startMinute(rule)
      for (const button of ['Pause session', 'Resume session']) {
        browser.click(() => fireEvent.click(screen.getByText(button)))
        for (let step = 0; step < 40; step++) {
          expect(browser.heard()).not.toContain(BREAK_MUSIC)
          await act(() => vi.advanceTimersByTimeAsync(25))
        }
      }
    })

    it('plays even when focus was paused straight after it began', async () => {
      await startMinute(rule, { isImpatient: true })
      await pass(5)
      expect(browser.heard()).toEqual([])
      await press('Resume session')
      await pass(63)

      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
    })

    it('plays in the next session too', async () => {
      await startMinute(rule)
      // Under a minute, so straight back to the Session page with no rating
      await press('Finish session')
      for (const label of [/Focus time/, /Break time/]) {
        fireEvent.change(screen.getByLabelText(label), {
          target: { value: '1' },
        })
      }
      await press(START_BUTTON)
      await pass(63)

      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
    })

    it('plays again in the break after the next focus', async () => {
      await startMinute(rule)
      await pass(123)
      await press(/Start interval/)
      await pass(63)

      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
    })
  },
)

describe('when the browser refuses break music', () => {
  it('says so, and Pause then Resume brings it back', async () => {
    await startMinute('page')
    browser.block(true)
    await pass(63)
    expect(browser.heard()).toEqual([])
    expect(toast()).toMatch(/browser blocked automatic music/)

    browser.block(false)
    await press('Pause session')
    await press('Resume session')
    expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
  })

  it('brings sound back when the next focus is started', async () => {
    await startMinute('page')
    browser.block(true)
    await pass(123)
    browser.block(false)
    await press(/Start interval/)
    expect(browser.heard()).toEqual([FOCUS])

    await pass(63)
    expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
  })
})

it('pauses and resumes break sound', async () => {
  await startMinute('page')
  await pass(70)
  await press('Pause session')
  expect(browser.heard()).toEqual([])

  await press('Resume session')
  expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
})

describe('the mute button', () => {
  it('silences music, chimes and ticks until it is pressed again', async () => {
    await startMinute('page')
    expect(browser.heard()).toEqual([FOCUS])
    await press('Mute sound')
    expect(browser.heard()).toEqual([])
    expect(
      screen.getByRole('button', { name: 'Mute sound', pressed: true }),
    ).toBeVisible()

    await pass(63)
    expect(browser.heard()).toEqual([])
    expect(chimes()).toEqual([])
    expect(browser.notes()).not.toContain(TICK_HZ)

    await press('Mute sound')
    expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
  })

  it('stays muted for the next interval, but not the next session', async () => {
    await startMinute('page')
    await press('Mute sound')
    await pass(123)
    await press(/Start interval/)
    expect(browser.heard()).toEqual([])

    await press('Finish session')
    await press('Skip')
    await press(START_BUTTON)
    expect(browser.heard()).toEqual([FOCUS])
  })

  it('answers to the M key, and Space pauses', async () => {
    await startMinute('page')
    browser.click(() => fireEvent.keyDown(document.body, { key: 'm' }))
    await pass(0.5)
    expect(browser.heard()).toEqual([])
    browser.click(() => fireEvent.keyDown(document.body, { key: 'M' }))
    await pass(0.5)
    expect(browser.heard()).toEqual([FOCUS])

    browser.click(() => fireEvent.keyDown(document.body, { key: ' ' }))
    await pass(0.5)
    expect(screen.getByRole('button', { name: 'Resume session' })).toBeVisible()
    expect(browser.heard()).toEqual([])
  })

  it('works while a session button has focus, as it does from the start', async () => {
    await startMinute('page')
    expect(screen.getByRole('button', { name: 'Pause session' })).toHaveFocus()
    browser.click(() =>
      fireEvent.keyDown(document.activeElement!, { key: 'm' }),
    )
    await pass(0.5)
    expect(browser.heard()).toEqual([])

    // Space on a focused Finish pauses, rather than ending the session
    const finish = screen.getByRole('button', { name: 'Finish session' })
    finish.focus()
    browser.click(() => fireEvent.keyDown(finish, { key: ' ' }))
    expect(fireEvent.keyUp(finish, { key: ' ' })).toBe(false)
    await pass(0.5)
    expect(screen.getByRole('button', { name: 'Resume session' })).toBeVisible()
  })
})

it('still guides breathing when there is no break music', async () => {
  vi.stubEnv('VITE_BREAK_TRACK_URL', '')
  await startMinute('page')
  await pass(63)

  expect(browser.heard()).toEqual([BREATHING])
  expect(toast()).toBe('')
})

it.each([
  ['focus', 5],
  ['a break', 63],
])('goes quiet when the app closes during %s', async (_, seconds) => {
  const { unmount } = await startMinute('page')
  await pass(seconds)
  expect(browser.heard()).not.toEqual([])
  unmount()
  await pass(2)

  expect(browser.heard()).toEqual([])
})

it('says why there is no sound, without waiting for the session to save', async () => {
  browser = fakeBrowserSound('page')
  vi.stubGlobal('AudioContext', undefined)
  signIn()
  const server = fakeServer()
  const answer = server.getMockImplementation()!
  server.mockImplementation(async (url, init) =>
    init?.method === 'POST' ? new Promise(() => {}) : answer(url, init),
  )
  renderWithQuery(<App />)
  await pass(0.5)
  await press(START_BUTTON)

  expect(toast()).toMatch(/Audio is unavailable in this browser/)
})

it('goes quiet when a session cannot start', async () => {
  browser = fakeBrowserSound('page')
  signIn()
  mockFetch((url, init) =>
    init.method === 'POST'
      ? { status: 500, body: { message: 'Could not start your session' } }
      : { body: {} },
  )
  renderWithQuery(<App />)
  await pass(0.5)
  await press(START_BUTTON)
  await pass(2)

  expect(toast()).toBe('Could not start your session')
  expect(browser.heard()).toEqual([])
})

describe.each<SoundRule>(['page', 'player'])(
  'after a reload during focus, allowed by the %s rule',
  (rule) => {
    async function reload() {
      browser = fakeBrowserSound(rule)
      signIn()
      mockFetch((url, init) => {
        if (init.method === 'PATCH') return { status: 204 }
        return {
          body: url.endsWith('/7')
            ? makeSession({ id: 7, ended_at: null })
            : {},
        }
      })
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(startSession(7, 1, 1, Date.now())),
      )
      renderWithQuery(<App />)
      await pass(0.5)
    }

    it('stays quiet and asks for a click, which the browser needs', async () => {
      await reload()

      expect(browser.heard()).toEqual([])
      expect(toast()).toMatch(/Resume or start a focus interval/)
    })

    it('keeps saying how to turn sound on, for as long as it is off', async () => {
      await reload()
      await pass(10)
      expect(toast()).toBe('')
      expect(
        screen.getByText(/Pause, then resume, to turn it on/),
      ).toBeVisible()

      await press('Pause session')
      expect(screen.getByText(/Resume to turn it on/)).toBeVisible()

      await press('Resume session')
      expect(screen.queryByText(/Sound is off/)).not.toBeInTheDocument()
    })

    it('still says so when the break begins', async () => {
      await reload()
      await pass(63)

      expect(screen.getByText('ROOM TO RESET')).toBeInTheDocument()
      expect(screen.getByText(/Sound is off/)).toBeVisible()
    })

    it('plays again after Pause and Resume, through to the break', async () => {
      await reload()
      await press('Pause session')
      await press('Resume session')
      expect(browser.heard()).toEqual([FOCUS])

      await pass(63)
      expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
    })
  },
)

describe('for a guest', () => {
  it('plays focus music, then break music and breathing', async () => {
    await startMinute('page', { isGuest: true })
    expect(browser.heard()).toEqual([FOCUS])

    await pass(63)
    expect(chimes()).toEqual(CHIME_HZ)
    expect(browser.heard()).toEqual([BREAK_MUSIC, BREATHING])
  })

  // A guest's session id is 0, which must not be taken to mean "no session"
  it('ticks for the last ten seconds of focus', async () => {
    await startMinute('page', { isGuest: true })
    await pass(62)

    expect(browser.notes(TICK_HZ)).toHaveLength(10)
  })
})

it('counts as music on an iPhone, so silent mode does not mute it', async () => {
  const audioSession = { type: 'auto' }
  Object.defineProperty(navigator, 'audioSession', {
    configurable: true,
    value: audioSession,
  })
  await startMinute('player')

  expect(audioSession.type).toBe('playback')
})
