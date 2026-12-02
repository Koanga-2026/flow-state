// @vitest-environment jsdom
// Pseudocode:
//   run the real app through the life of a session, including the parts that
//   go wrong: failed saves, reloads, sleeping tabs, blocked storage
//   -> check what the person sees, and what is saved for them

import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Profiler } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../client/App'
import { SESSION_STORAGE_KEY } from '../../client/lib/activeSessionStorage'
import { startSession } from '../../client/lib/timer'
import { WELCOME_STORAGE_KEY } from '../../client/lib/welcomeStorage'
import type { Session, SessionUpdate } from '../../models/session'
import { fakeAuth, resetAuth, signIn } from '../helpers/fakeAuth0'
import { makeFlow, makeSession } from '../helpers/fixtures'
import { START_BUTTON } from '../helpers/labels'
import { bodyOf, mockFetch } from '../helpers/mockFetch'
import { renderWithQuery } from '../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../helpers/fakeAuth0'))

// Sound has its own tests, in App.sound.test.tsx
vi.mock('../../client/lib/audio', () => import('../helpers/silentAudio'))

const MINUTE = 60_000
const HOUR = 60 * MINUTE

type Reply = { status?: number; body?: unknown }

// Pseudocode: an API that remembers sessions, until a test breaks one part
//   fail('PATCH', reply) -> answer every PATCH with that instead
//   hold('PATCH')        -> leave every PATCH waiting until it is let go
function fakeServer(initial: Session[] = []) {
  let sessions = [...initial]
  const failures = new Map<string, Reply>()
  const held = new Map<string, Promise<void>>()

  function reply(url: string, init: RequestInit): Reply {
    const method = init.method ?? 'GET'
    const failure = failures.get(method)
    if (failure && url.startsWith('/api/v1/sessions')) return failure
    if (url === '/api/v1/flows') return { body: [makeFlow()] }
    if (url === '/api/v1/profile') return { body: {} }
    const id = Number(url.split('/').pop())
    if (method === 'POST') {
      const created = makeSession({
        ...(bodyOf(init) as object),
        id: 99,
        ended_at: null,
        intervals_completed: 0,
        total_focus_seconds: 0,
        started_at: new Date().toISOString(),
      })
      sessions = [created, ...sessions]
      return { status: 201, body: created }
    }
    if (method === 'PATCH') {
      const changes = bodyOf(init) as object
      sessions = sessions.map((session) =>
        session.id === id ? { ...session, ...changes } : session,
      )
      return { status: 204 }
    }
    if (!Number.isInteger(id)) return { body: sessions }
    const session = sessions.find((session) => session.id === id)
    return session
      ? { body: session }
      : { status: 404, body: { message: 'Session not found' } }
  }

  const fetchMock = mockFetch(reply)
  const answer = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation(async (url, init) => {
    await held.get(init?.method ?? 'GET')
    return answer(url, init)
  })

  return {
    fetchMock,
    saves: () =>
      fetchMock.mock.calls
        .filter(([, init]) => init?.method === 'PATCH')
        .map(([, init]) => bodyOf(init) as SessionUpdate),
    fail(method: string, failure: Reply) {
      failures.set(method, failure)
    },
    recover() {
      failures.clear()
    },
    hold(method: string) {
      let letGo = () => {}
      held.set(method, new Promise((resolve) => (letGo = resolve)))
      return () => {
        held.delete(method)
        letGo()
      }
    },
    remove(id: number) {
      sessions = sessions.filter((session) => session.id !== id)
    },
  }
}

const SERVER_DOWN = { status: 500, body: { message: 'Could not save' } }

// A session that began five minutes ago, as a reload would find it
function saveForReload(id = 7, focus = 25, startedAgo = 5 * MINUTE) {
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify(startSession(id, focus, 5, Date.now() - startedAgo)),
  )
}

function running(overrides: Partial<Session> = {}) {
  return makeSession({
    id: 7,
    ended_at: null,
    intervals_completed: 0,
    total_focus_seconds: 0,
    ...overrides,
  })
}

async function restoreSession() {
  saveForReload()
  const server = fakeServer([running()])
  const user = userEvent.setup()
  const view = renderWithQuery(<App />)
  await screen.findByRole('timer')
  return { ...server, user, view }
}

function button(name: string | RegExp) {
  return screen.getByRole('button', { name })
}

function isSavedForReload() {
  return localStorage.getItem(SESSION_STORAGE_KEY) !== null
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  signIn()
})

afterEach(() => {
  resetAuth()
  vi.useRealTimers()
})

describe('finishing a session', () => {
  it('keeps it, paused, when saving fails, so it can be tried again', async () => {
    const { user, fail, recover, saves } = await restoreSession()
    fail('PATCH', SERVER_DOWN)

    await user.click(button('Finish session'))
    expect(await screen.findByText('Could not save')).toBeInTheDocument()
    expect(button('Resume session')).toBeEnabled()
    expect(isSavedForReload()).toBe(true)

    recover()
    await user.click(button('Finish session'))
    expect(
      await screen.findByRole('heading', { name: 'How did that feel?' }),
    ).toBeInTheDocument()
    expect(saves().at(-1)).toHaveProperty('ended_at')
    expect(isSavedForReload()).toBe(false)
  })

  it('stops the clock while it saves, and saves once', async () => {
    const { user, hold, saves } = await restoreSession()
    const letGo = hold('PATCH')

    await user.click(button('Finish session'))
    const time = screen.getByRole('timer').textContent
    expect(button('Finish session')).toBeDisabled()
    await user.click(button('Finish session'))
    await new Promise((resolve) => setTimeout(resolve, 1200))
    expect(screen.getByRole('timer')).toHaveTextContent(time!)

    letGo()
    await screen.findByRole('heading', { name: 'How did that feel?' })
    expect(saves()).toHaveLength(1)
  })

  it.each([
    [25, 59, false],
    [25, 60, true],
    // A quick demo length only has to run once
    [0.1, 3, false],
    [0.1, 7, true],
  ])(
    'with %s min focus, after %i seconds asks how it felt: %s',
    async (focus, seconds, isAsked) => {
      saveForReload(7, focus, seconds * 1000)
      fakeServer([running()])
      const user = userEvent.setup()
      renderWithQuery(<App />)
      await user.click(
        await screen.findByRole('button', { name: 'Finish session' }),
      )

      if (isAsked) {
        expect(
          await screen.findByRole('heading', { name: 'How did that feel?' }),
        ).toBeInTheDocument()
      } else {
        expect(await screen.findByText(/Session saved/)).toBeInTheDocument()
        expect(
          screen.queryByRole('heading', { name: 'How did that feel?' }),
        ).not.toBeInTheDocument()
      }
    },
  )

  it('appears in History, without a reload', async () => {
    const { user } = await restoreSession()
    await user.click(button('Finish session'))
    await user.click(await screen.findByRole('button', { name: 'Skip' }))

    await user.click(screen.getByRole('link', { name: 'History' }))
    expect(await screen.findByText('5 min focus')).toBeInTheDocument()
    expect(screen.queryByText('Unfinished')).not.toBeInTheDocument()
  })

  it('shows its rating in Insights, without a reload', async () => {
    const { user } = await restoreSession()
    await user.click(button('Finish session'))
    await user.click(await screen.findByRole('button', { name: 'Great' }))

    await user.click(await screen.findByRole('link', { name: 'Insights' }))
    expect(
      await screen.findByRole('region', { name: 'How your sessions felt' }),
    ).toHaveTextContent('5.0 out of 5 from 1 rating')
  })

  it('takes one rating, however often it is clicked', async () => {
    const { user, hold, saves } = await restoreSession()
    await user.click(button('Finish session'))
    const great = await screen.findByRole('button', { name: 'Great' })
    const letGo = hold('PATCH')
    const before = saves().length

    await user.click(great)
    expect(great).toBeDisabled()
    expect(button('Skip')).toBeDisabled()
    await user.click(button('Rough'))

    letGo()
    expect(
      await screen.findByRole('button', { name: START_BUTTON }),
    ).toBeVisible()
    expect(saves().slice(before)).toEqual([{ rating: 5 }])
  })

  it('leaves the timer when it was deleted somewhere else', async () => {
    const { user, remove, fail } = await restoreSession()
    remove(7)
    fail('PATCH', { status: 404, body: { message: 'Session not found' } })

    await user.click(button('Finish session'))

    await waitFor(() =>
      expect(screen.queryByRole('timer')).not.toBeInTheDocument(),
    )
    expect(screen.getByText(/That session was deleted/)).toBeInTheDocument()
    expect(button(START_BUTTON)).toHaveFocus()
    expect(isSavedForReload()).toBe(false)
  })
})

describe('saving along the way', () => {
  it('says so when a pause cannot be saved, and stays paused', async () => {
    const { user, fail } = await restoreSession()
    fail('PATCH', SERVER_DOWN)

    await user.click(button('Pause session'))

    expect(await screen.findByText('Could not save')).toBeInTheDocument()
    expect(button('Resume session')).toBeEnabled()
  })

  it('says so when a finished focus cannot be saved, and starts the break', async () => {
    saveForReload(7, 25, 25 * MINUTE + 1000)
    const { fail } = fakeServer([running()])
    fail('PATCH', SERVER_DOWN)
    renderWithQuery(<App />)

    expect(await screen.findByText('ROOM TO RESET')).toBeInTheDocument()
    expect(await screen.findByText('Could not save')).toBeInTheDocument()
  })

  it("sends the person's token with every save", async () => {
    signIn('abc123')
    const { user, fetchMock } = await restoreSession()

    await user.click(button('Pause session'))
    await user.click(button('Finish session'))
    await user.click(await screen.findByRole('button', { name: 'Good' }))
    await screen.findByRole('button', { name: START_BUTTON })

    const saves = fetchMock.mock.calls.filter(
      ([, init]) => init?.method === 'PATCH',
    )
    expect(saves).toHaveLength(3)
    for (const [, init] of saves) {
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer abc123' })
    }
  })
})

describe('time', () => {
  async function tick(ms: number) {
    for (let passed = 0; passed < ms; passed += 250) {
      await act(() => vi.advanceTimersByTimeAsync(250))
    }
  }

  async function begin(focus = '1', rest = '1') {
    vi.useFakeTimers()
    const server = fakeServer()
    const view = renderWithQuery(<App />)
    await tick(500)
    fireEvent.change(screen.getByLabelText(/Focus time/), {
      target: { value: focus },
    })
    fireEvent.change(screen.getByLabelText(/Break time/), {
      target: { value: rest },
    })
    fireEvent.click(button(START_BUTTON))
    await tick(250)
    return { ...server, view }
  }

  it('shows the whole focus, however long the page was open first', async () => {
    vi.useFakeTimers()
    fakeServer()
    renderWithQuery(<App />)
    await act(() => vi.advanceTimersByTimeAsync(90_000))
    fireEvent.click(button(START_BUTTON))
    await act(() => vi.advanceTimersByTimeAsync(20))

    expect(screen.getByRole('timer')).toHaveTextContent('25:00')
    expect(document.title).toMatch(/^25:00/)
  })

  it('does not keep redrawing a page with no timer', async () => {
    vi.useFakeTimers()
    fakeServer()
    let redraws = 0
    renderWithQuery(
      <Profiler id="app" onRender={() => redraws++}>
        <App />
      </Profiler>,
    )
    await tick(2000)
    const before = redraws
    await tick(30_000)

    expect(redraws - before).toBeLessThanOrEqual(1)
  })

  it('moves on to a new week while Insights is left open', async () => {
    vi.useFakeTimers()
    const sundayNight = new Date(2026, 10, 29, 23, 58)
    vi.setSystemTime(sundayNight)
    const started_at = new Date(2026, 10, 29, 10).toISOString()
    fakeServer([makeSession({ started_at, total_focus_seconds: 1500 })])
    window.history.replaceState(null, '', '/#rhythm')
    renderWithQuery(<App />)
    await tick(2000)
    const thisWeek = () =>
      screen.getByText('Focus this week').closest('.stat-tile')
    expect(thisWeek()).toHaveTextContent('25 min')

    await act(() => vi.advanceTimersByTimeAsync(3 * MINUTE))
    expect(thisWeek()).toHaveTextContent('0 min')
  })

  it('carries on to the next interval and adds both up', async () => {
    const { saves } = await begin()
    await tick(2 * MINUTE)
    fireEvent.click(button('Start interval 2'))
    await tick(500)
    expect(screen.getByText('Interval 02')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/^(01:00|00:59)$/)

    await tick(MINUTE)
    fireEvent.click(button('Finish session'))
    await tick(500)
    expect(saves().at(-1)).toMatchObject({
      intervals_completed: 2,
      total_focus_seconds: 120,
    })
  })

  it('does not count paused time as focus', async () => {
    const { saves } = await begin('25')
    await tick(10_000)
    fireEvent.click(button('Pause session'))
    await tick(5 * MINUTE)
    fireEvent.click(button('Resume session'))
    await tick(10_000)
    fireEvent.click(button('Finish session'))
    await tick(500)

    const seconds = saves().at(-1)!.total_focus_seconds!
    expect(seconds).toBeGreaterThanOrEqual(19)
    expect(seconds).toBeLessThanOrEqual(22)
  })

  it('does not count the break as focus', async () => {
    const { saves } = await begin('1', '5')
    await tick(3 * MINUTE)
    fireEvent.click(button('Finish session'))
    await tick(500)

    expect(saves().at(-1)).toMatchObject({ total_focus_seconds: 60 })
  })

  it('catches up as soon as a sleeping tab is looked at again', async () => {
    await begin('25')
    // The computer sleeps: time passes, but no timer runs
    vi.setSystemTime(Date.now() + 25 * MINUTE)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(screen.getByText('ROOM TO RESET')).toBeInTheDocument()
  })

  it('saves nothing more once the app is closed', async () => {
    const { view, saves } = await begin()
    view.unmount()
    await tick(2 * MINUTE)

    expect(saves()).toEqual([])
  })

  // As a browser does when a tab is closed, or its page reloaded
  function closePage(view: { unmount: () => void }) {
    window.dispatchEvent(new Event('pagehide'))
    view.unmount()
  }

  it('does not count time after the tab was closed as focus', async () => {
    const { view, saves } = await begin('25')
    await tick(MINUTE)
    closePage(view)
    vi.setSystemTime(Date.now() + 10 * HOUR)

    renderWithQuery(<App />)
    await tick(2000)
    expect(screen.getByRole('timer')).toHaveTextContent(/^23:5\d$/)
    fireEvent.click(button('Finish session'))
    await tick(500)

    const counted = saves().at(-1)!.total_focus_seconds!
    expect(counted).toBeGreaterThanOrEqual(60)
    expect(counted).toBeLessThan(70)
  })

  it('carries on after a quick reload', async () => {
    const { view } = await begin('25')
    await tick(MINUTE)
    closePage(view)
    vi.setSystemTime(Date.now() + 1500)

    renderWithQuery(<App />)
    await tick(1000)
    expect(screen.getByRole('timer')).toHaveTextContent(/^23:5\d$/)
    expect(button('Pause session')).toBeInTheDocument()
  })

  it('carries on from the same place when reloaded again and again', async () => {
    let { view } = await begin('25')
    for (let reload = 0; reload < 3; reload++) {
      closePage(view)
      vi.setSystemTime(Date.now() + HOUR)
      view = renderWithQuery(<App />)
      await tick(1000)
    }

    expect(screen.getByRole('timer')).toHaveTextContent(/^24:5\d$/)
  })

  it('does not count time away from a break either', async () => {
    const { view } = await begin('1', '5')
    await tick(2 * MINUTE)
    closePage(view)
    vi.setSystemTime(Date.now() + HOUR)

    renderWithQuery(<App />)
    await tick(1000)
    expect(screen.getByText('ROOM TO RESET')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/^0(4:0|3:5)\d$/)
  })

  it('still counts focus when the browser discards a sleeping tab', async () => {
    const { view } = await begin('25')
    // No "page is going away": the phone was only locked
    view.unmount()
    vi.setSystemTime(Date.now() + 25 * MINUTE)

    renderWithQuery(<App />)
    await tick(1000)
    expect(screen.getByText('ROOM TO RESET')).toBeInTheDocument()
  })

  it('skips the time away when the browser brings a page back', async () => {
    await begin('25')
    window.dispatchEvent(new Event('pagehide'))
    vi.setSystemTime(Date.now() + HOUR)
    const shown = Object.assign(new Event('pageshow'), { persisted: true })
    act(() => {
      window.dispatchEvent(shown)
    })
    await tick(1000)

    expect(screen.getByRole('timer')).toHaveTextContent(/^24:5\d$/)
  })
})

describe('opening the app again', () => {
  it('waits until it knows who is signed in', async () => {
    saveForReload()
    const { fetchMock } = fakeServer([running()])
    resetAuth()
    fakeAuth.isLoading = true
    const { unmount } = renderWithQuery(<App />)

    expect(button(START_BUTTON)).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
    unmount()

    fakeAuth.isLoading = false
    signIn()
    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })

  it('does not start a new session while it looks for the old one', async () => {
    saveForReload()
    const { hold } = fakeServer([running()])
    const letGo = hold('GET')
    renderWithQuery(<App />)
    expect(button(START_BUTTON)).toBeDisabled()

    letGo()
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })

  it('keeps a session it cannot check, and finds it next time', async () => {
    saveForReload()
    const { fail, recover } = fakeServer([running()])
    fail('GET', { status: 500, body: { message: 'Down' } })
    const { unmount } = renderWithQuery(<App />)

    expect(await screen.findByText(/could not be restored/)).toBeInTheDocument()
    expect(button(START_BUTTON)).toBeEnabled()
    expect(isSavedForReload()).toBe(true)
    unmount()

    recover()
    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })

  it('keeps a session through a visit without signing in', async () => {
    saveForReload()
    fakeServer([running()])
    resetAuth()
    const { unmount } = renderWithQuery(<App />)
    await waitFor(() => expect(button(START_BUTTON)).toBeEnabled())
    expect(isSavedForReload()).toBe(true)
    unmount()

    signIn()
    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })

  it('keeps a paused session paused, with the same time left', async () => {
    const { user, view } = await restoreSession()
    await user.click(button('Pause session'))
    const time = screen.getByRole('timer').textContent
    view.unmount()

    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toHaveTextContent(time!)
    expect(button('Resume session')).toBeInTheDocument()
  })

  // Alice starts a session, and leaves without finishing it
  async function leaveRunning() {
    const server = fakeServer()
    const user = userEvent.setup()
    const { unmount } = renderWithQuery(<App />)
    await user.click(await screen.findByRole('button', { name: START_BUTTON }))
    await screen.findByRole('timer')
    unmount()
    return { ...server, user }
  }

  it("keeps one person's session when another signs in", async () => {
    const { fetchMock } = await leaveRunning()
    const calls = fetchMock.mock.calls.length
    signIn('bob-token', 'auth0|bob')
    const { unmount } = renderWithQuery(<App />)
    await waitFor(() => expect(button(START_BUTTON)).toBeEnabled())
    expect(fetchMock.mock.calls.slice(calls).map(([url]) => url)).not.toContain(
      '/api/v1/sessions/99',
    )
    unmount()

    signIn()
    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })

  it("keeps one person's session through a guest's", async () => {
    const { user } = await leaveRunning()
    resetAuth()
    const { unmount } = renderWithQuery(<App />)
    await user.click(button(START_BUTTON))
    await user.click(button('Finish session'))
    unmount()

    signIn()
    renderWithQuery(<App />)
    expect(await screen.findByRole('timer')).toBeInTheDocument()
  })
})

describe('when the browser blocks storage', () => {
  it('still runs a session, and says it cannot be recovered', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)
    await waitFor(() => expect(button(START_BUTTON)).toBeEnabled())
    await user.click(button(START_BUTTON))

    expect(await screen.findByRole('timer')).toHaveTextContent('25:00')
    expect(
      screen.getByText('Session recovery is unavailable in this browser.'),
    ).toBeInTheDocument()
  })
})

describe('a session that was just started', () => {
  it('loads the history once for the pages that share it', async () => {
    const { fetchMock } = fakeServer([makeSession()])
    const user = userEvent.setup()
    renderWithQuery(<App />)
    for (const page of ['History', 'Insights', 'History', 'Profile']) {
      await user.click(screen.getByRole('link', { name: page }))
      await screen.findByRole('heading', { level: 1 })
    }
    await waitFor(() => expect(screen.getByText('Your stats')).toBeVisible())

    const loads = fetchMock.mock.calls.filter(
      ([url, init]) => url === '/api/v1/sessions' && init?.method === 'GET',
    )
    expect(loads.length).toBeLessThanOrEqual(1)
  })

  it('appears in History after it is finished, without a reload', async () => {
    fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)
    await user.click(screen.getByRole('link', { name: 'History' }))
    expect(
      await screen.findByText(/No completed sessions yet/),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Session' }))
    await user.click(await screen.findByRole('button', { name: START_BUTTON }))
    await user.click(
      await screen.findByRole('button', { name: 'Finish session' }),
    )
    await user.click(await screen.findByRole('link', { name: 'History' }))
    expect(await screen.findByText('Lofi focus')).toBeInTheDocument()
  })
})
