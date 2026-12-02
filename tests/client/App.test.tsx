// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../client/App'
import { DEFAULT_PROFILE_PICTURE } from '../../models/user'
import { SHOW_MS } from '../../client/components/Welcome'
import { LEAVE_MS } from '../../client/hooks/useWelcome'
import { SESSION_STORAGE_KEY } from '../../client/lib/activeSessionStorage'
import { startSession } from '../../client/lib/timer'
import { WELCOME_STORAGE_KEY } from '../../client/lib/welcomeStorage'
import { fakeAuth, resetAuth, signIn } from '../helpers/fakeAuth0'
import { makeFlow, makeSession } from '../helpers/fixtures'
import { bodyOf, mockFetch } from '../helpers/mockFetch'
import { renderWithQuery } from '../helpers/renderWithQuery'

// Auth0 never loads in tests, so stand in a user the tests sign in
vi.mock('@auth0/auth0-react', () => import('../helpers/fakeAuth0'))

const uploadedPicture = 'data:image/jpeg;base64,/9j//9k='
vi.mock('../../client/lib/profilePicture', () => ({
  prepareProfilePicture: async () => uploadedPicture,
}))

// jsdom cannot play audio, so swap in a silent stand-in
const chime = vi.fn()
const setOwnTrack = vi.fn()
vi.mock('../../client/lib/audio', () => ({
  SessionAudio: class {
    playFocus = async () => {}
    playBreak = async () => {}
    resetTracks = () => {}
    unlock = () => {}
    primeBreakMusic = () => {}
    stop = () => {}
    chime = chime
    tick = vi.fn()
    setFocusTimeRemaining = vi.fn()
    setBreathingTime = vi.fn()
    setAtmosphere = vi.fn()
    setOwnTrack = setOwnTrack
  },
}))

// A tiny fake API that remembers sessions in memory
function fakeServer(initial = [makeSession()], flows = [makeFlow()]) {
  let sessions = [...initial]
  let profile = {}
  const fetchMock = mockFetch((url, init) => {
    if (url === '/api/v1/flows') return { body: flows }
    const id = Number(url.split('/').pop())
    const method = init.method ?? 'GET'
    if (url === '/api/v1/profile') {
      if (method === 'PATCH') profile = bodyOf(init) as object
      return { body: profile }
    }
    if (method === 'POST') {
      const created = makeSession({
        ...(bodyOf(init) as object),
        id: 99,
        ended_at: null,
        intervals_completed: 0,
        total_focus_seconds: 0,
      })
      sessions = [created, ...sessions]
      return { status: 201, body: created }
    }
    if (method === 'PATCH') {
      sessions = sessions.map((session) =>
        session.id === id
          ? { ...session, ...(bodyOf(init) as object) }
          : session,
      )
      return { status: 204 }
    }
    if (Number.isInteger(id)) {
      const session = sessions.find((session) => session.id === id)
      return session
        ? { body: session }
        : { status: 404, body: { message: 'Session not found' } }
    }
    return { body: sessions }
  })
  const callsTo = (method: string) =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === method)
  return { fetchMock, callsTo }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  document.body.dataset.theme = ''
  signIn()
})

afterEach(() => resetAuth())

describe('App', () => {
  it('opens the profile page from the signed-in header and allows sign out', async () => {
    fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(screen.getByRole('link', { name: 'Profile' }))

    expect(
      await screen.findByRole('heading', { name: 'Profile' }),
    ).toBeVisible()
    expect(document.title).toBe('Profile — Flowstate')
    expect(window.location.hash).toBe('#profile')
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(fakeAuth.logout).toHaveBeenCalledWith({
      logoutParams: { returnTo: window.location.origin },
    })
  })

  it('saves profile edits in the header and shows focus stats', async () => {
    fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)
    await user.click(screen.getByRole('link', { name: 'Profile' }))
    expect(await screen.findByText('50 min')).toBeVisible()
    await user.click(
      await screen.findByRole('button', { name: 'Edit profile' }),
    )
    await user.type(screen.getByLabelText('Display name'), 'Alice Lee')
    await user.upload(
      screen.getByLabelText('Choose a profile picture'),
      new File(['picture'], 'alice.png', { type: 'image/png' }),
    )
    expect(
      await screen.findByAltText('Profile picture preview'),
    ).toHaveAttribute('src', uploadedPicture)
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(await screen.findByText('Profile saved.')).toBeVisible()
    const profileLink = screen.getByRole('link', { name: 'Profile' })
    expect(screen.getByRole('heading', { name: 'Alice Lee' })).toBeVisible()
    expect(profileLink.querySelector('img')).toHaveAttribute(
      'src',
      uploadedPicture,
    )

    await user.click(screen.getByRole('button', { name: 'Edit profile' }))
    await user.click(
      screen.getByRole('button', { name: 'Remove profile picture' }),
    )
    expect(screen.getByAltText('Profile picture preview')).toHaveAttribute(
      'src',
      DEFAULT_PROFILE_PICTURE,
    )
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Profile saved.')).toBeVisible()
    expect(profileLink.querySelector('img')).toHaveAttribute(
      'src',
      DEFAULT_PROFILE_PICTURE,
    )
  })

  it('shows setup, history and insights on separate pages', async () => {
    fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    expect(screen.getByRole('banner')).toHaveTextContent('Flowstate')
    expect(
      screen.getByRole('heading', { name: 'Start a focus session: Lofi' }),
    ).toHaveClass('sr-only')
    expect(document.title).toBe('Flowstate — Room to focus')
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled()
    expect(
      screen.queryByRole('heading', { name: 'My Flow States' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'History' }))
    expect(await screen.findByText('Forest focus')).toBeInTheDocument()
    expect(document.title).toBe('History — Flowstate')
    expect(
      screen.queryByRole('button', { name: 'Start' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Insights' }))
    expect(
      await screen.findByRole('heading', {
        name: 'My Flow Charts',
      }),
    ).toBeVisible()
    expect(document.title).toBe('Insights — Flowstate')
    expect(
      screen.queryByRole('heading', { name: 'My Flow States' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Session' }))
    expect(await screen.findByRole('button', { name: 'Start' })).toBeVisible()
  })

  it('opens in the lofi atmosphere, listed first', () => {
    fakeServer()
    renderWithQuery(<App />)

    expect(document.body.dataset.theme).toBe('lofi')
    const scenes = screen.getAllByRole('button', {
      name: /^(Lofi|Forest|Ocean|Dusk)$/,
    })
    expect(scenes.map((scene) => scene.textContent)).toEqual([
      'Lofi',
      'Forest',
      'Ocean',
      'Dusk',
    ])
    expect(scenes[0]).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts a session in the chosen theme and saves it for recovery', async () => {
    const { callsTo } = fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(screen.getByRole('button', { name: 'Dusk' }))
    expect(
      screen.getByRole('heading', { name: 'Start a focus session: Dusk' }),
    ).toHaveClass('sr-only')
    await user.click(await screen.findByRole('button', { name: 'Start' }))

    expect(await screen.findByRole('timer')).toHaveTextContent('25:00')
    expect(
      screen.queryByRole('heading', { name: 'My Flow States' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Flowstate home' }),
    ).not.toBeInTheDocument()
    expect(bodyOf(callsTo('POST')[0][1])).toEqual({
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'dusk',
    })
    expect(document.body.dataset.theme).toBe('dusk')
    const saved = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY)!)
    expect(saved).toMatchObject({ id: 99, phase: 'focus', focus: 25 })
  })

  it('saves progress on pause and an end time on finish', async () => {
    const { callsTo } = fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(await screen.findByRole('button', { name: 'Start' }))
    await user.click(
      await screen.findByRole('button', { name: 'Pause session' }),
    )
    expect(screen.getByText('TAKE YOUR TIME')).toBeInTheDocument()
    await waitFor(() => expect(callsTo('PATCH')).toHaveLength(1))
    expect(bodyOf(callsTo('PATCH')[0][1])).toEqual({
      intervals_completed: 0,
      total_focus_seconds: expect.any(Number),
    })

    await user.click(screen.getByRole('button', { name: 'Finish session' }))

    expect(await screen.findByText(/Session saved/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'History' })).toBeVisible()
    expect(
      screen.queryByRole('link', { name: 'Flowstate home' }),
    ).not.toBeInTheDocument()
    expect(bodyOf(callsTo('PATCH')[1][1])).toHaveProperty('ended_at')
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('shows the server error when a session cannot start', async () => {
    mockFetch((url, init) =>
      init.method === 'POST'
        ? { status: 500, body: { message: 'Could not start your session' } }
        : { body: [] },
    )
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(await screen.findByRole('button', { name: 'Start' }))

    expect(
      await screen.findByText('Could not start your session'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('restores an unfinished session after a reload', async () => {
    fakeServer([makeSession({ id: 7, theme: 'ocean', ended_at: null })])
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    renderWithQuery(<App />)

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(screen.getByText(/Welcome back/)).toBeInTheDocument()
    expect(document.body.dataset.theme).toBe('ocean')
  })

  it('forgets a saved session that was already finished', async () => {
    fakeServer([makeSession({ id: 7 })])
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    renderWithQuery(<App />)

    await waitFor(() =>
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull(),
    )
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('forgets a saved session that was deleted', async () => {
    fakeServer([])
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    renderWithQuery(<App />)

    await waitFor(() =>
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull(),
    )
  })

  it('moves to the break when focus time is up, chimes and saves', async () => {
    const { callsTo } = fakeServer([
      makeSession({ id: 7, ended_at: null, intervals_completed: 0 }),
    ])
    // A focus that ended a second ago
    const startedAt = Date.now() - 25 * 60_000 - 1000
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, startedAt)),
    )
    renderWithQuery(<App />)

    expect(await screen.findByText('ROOM TO RESET')).toBeInTheDocument()
    expect(chime).toHaveBeenCalled()
    await waitFor(() => expect(callsTo('PATCH')).toHaveLength(1))
    expect(bodyOf(callsTo('PATCH')[0][1])).toEqual({
      intervals_completed: 1,
      total_focus_seconds: 1500,
    })
  })

  it('starts a saved flow straight away, with its own picture and music', async () => {
    const image_url = 'https://cdn.example/me.jpg'
    const audio_url = 'https://cdn.example/me.mp3'
    const { callsTo } = fakeServer([], [makeFlow({ image_url, audio_url })])
    const user = userEvent.setup()
    const { container } = renderWithQuery(<App />)

    await user.click(screen.getByRole('link', { name: 'Flows' }))
    expect(document.title).toBe('Flows — Flowstate')
    await user.click(
      await screen.findByRole('button', { name: 'Use Morning writing' }),
    )

    expect(await screen.findByRole('timer')).toHaveTextContent('40:00')
    expect(bodyOf(callsTo('POST')[0][1])).toEqual({
      focus_minutes: 40,
      break_minutes: 8,
      theme: 'ocean',
      image_url,
      audio_url,
      flow_id: 1,
    })
    expect(document.body.dataset.theme).toBe('ocean')
    const art = container.querySelector<HTMLElement>('.session-art')!
    expect(art.style.getPropertyValue('--scene-image')).toContain(image_url)
    expect(setOwnTrack).toHaveBeenLastCalledWith(audio_url)

    await user.click(screen.getByRole('button', { name: 'Pause session' }))
    await user.click(screen.getByRole('button', { name: 'Finish session' }))
    await user.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByRole('timer')).toHaveTextContent('25:00')
    expect(art.style.getPropertyValue('--scene-image')).toBe('')
    expect(setOwnTrack).toHaveBeenLastCalledWith(undefined)
  })

  describe('after a session with some focus', () => {
    // A focus that began five minutes ago, finished by the click
    async function finishSession() {
      const server = fakeServer([
        makeSession({ id: 7, ended_at: null, theme: 'ocean' }),
      ])
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify(startSession(7, 25, 5, Date.now() - 5 * 60_000)),
      )
      const user = userEvent.setup()
      renderWithQuery(<App />)
      await user.click(
        await screen.findByRole('button', { name: 'Finish session' }),
      )
      const question = await screen.findByRole('heading', {
        name: 'How did that feel?',
      })
      return { ...server, user, question }
    }

    it('asks how it felt, saves the answer, then goes home', async () => {
      const { callsTo, user, question } = await finishSession()
      expect(question).toHaveFocus()
      expect(
        screen.queryByRole('link', { name: 'History' }),
      ).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Good' }))

      expect(await screen.findByRole('button', { name: 'Start' })).toHaveFocus()
      const [url, init] = callsTo('PATCH').at(-1)!
      expect(url).toBe('/api/v1/sessions/7')
      expect(bodyOf(init)).toEqual({ rating: 4 })
      expect(screen.getByText(/rating is saved/)).toBeInTheDocument()
    })

    it('can be skipped, without saving a rating', async () => {
      const { callsTo, user } = await finishSession()
      const saves = callsTo('PATCH').length

      await user.click(screen.getByRole('button', { name: 'Skip' }))

      expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
      expect(callsTo('PATCH')).toHaveLength(saves)
    })

    it('saves a reflection without requiring a rating', async () => {
      const { callsTo, user } = await finishSession()
      await user.type(
        screen.getByRole('textbox', { name: /what did you use this session/i }),
        'Study session. Finished the first chapter.',
      )
      await user.click(screen.getByRole('button', { name: 'Save note' }))

      expect(await screen.findByRole('button', { name: 'Start' })).toHaveFocus()
      expect(bodyOf(callsTo('PATCH').at(-1)![1])).toEqual({
        reflection: 'Study session. Finished the first chapter.',
      })
    })

    it('stays, so you can try again, when saving fails', async () => {
      const { user } = await finishSession()
      mockFetch(() => ({
        status: 500,
        body: { message: 'Could not save your session' },
      }))

      await user.click(screen.getByRole('button', { name: 'Great' }))

      expect(
        await screen.findByText('Could not save your session'),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Great' })).toBeEnabled()
    })
  })

  it('stays on Flows and says why when a flow cannot start', async () => {
    mockFetch((url, init) =>
      init.method === 'POST'
        ? { status: 500, body: { message: 'Could not start your session' } }
        : { body: url === '/api/v1/flows' ? [makeFlow()] : [] },
    )
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(screen.getByRole('link', { name: 'Flows' }))
    await user.click(
      await screen.findByRole('button', { name: 'Use Morning writing' }),
    )

    expect(
      await screen.findByText('Could not start your session'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'My Flows' })).toBeVisible()
  })

  it("brings back a flow's picture and music after a reload", async () => {
    const image_url = 'https://cdn.example/me.jpg'
    const audio_url = 'https://cdn.example/me.mp3'
    fakeServer([makeSession({ id: 7, ended_at: null, image_url, audio_url })])
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    const { container } = renderWithQuery(<App />)

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(container.querySelector('.session-art')).toHaveAttribute(
      'data-own-image',
    )
    expect(setOwnTrack).toHaveBeenLastCalledWith(audio_url)
  })

  it('does not show a sound toggle on the home screen', () => {
    fakeServer()
    renderWithQuery(<App />)

    expect(
      screen.queryByRole('button', { name: /Sound (on|off)/ }),
    ).not.toBeInTheDocument()
  })
})

describe('App for a guest', () => {
  beforeEach(() => resetAuth())

  it('locks Flows, Past flows and Your rhythm, without loading anything', async () => {
    const { fetchMock } = fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(screen.getByRole('link', { name: 'History' }))
    expect(
      await screen.findByText('Sign in to see your past flows'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Insights' }))
    expect(
      await screen.findByText('Sign in to see your rhythm'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Flows' }))
    expect(
      await screen.findByText('Sign in to make your own flows'),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('runs a session in the browser only, and saves nothing', async () => {
    const { fetchMock } = fakeServer()
    const user = userEvent.setup()
    renderWithQuery(<App />)

    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(await screen.findByRole('timer')).toHaveTextContent('25:00')
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Pause session' }))
    await user.click(screen.getByRole('button', { name: 'Finish session' }))

    expect(
      await screen.findByText(/Sign in to keep your flows/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not try to restore a saved session', () => {
    const { fetchMock } = fakeServer()
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    renderWithQuery(<App />)

    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('App at the start of a visit', () => {
  beforeEach(() => sessionStorage.removeItem(WELCOME_STORAGE_KEY))
  afterEach(() => vi.useRealTimers())

  it('welcomes you, then takes you to the home page, once per visit', () => {
    vi.useFakeTimers()
    fakeServer()
    const { unmount } = renderWithQuery(<App />)

    expect(screen.getByRole('heading', { name: 'Flowstate' })).toBeVisible()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Start' }),
    ).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(SHOW_MS))
    expect(screen.getByRole('button', { name: 'Start' })).toBeVisible()
    act(() => vi.advanceTimersByTime(LEAVE_MS))
    expect(screen.queryByText(/Room to breathe/)).not.toBeInTheDocument()
    unmount()

    renderWithQuery(<App />)
    expect(screen.queryByText(/Room to breathe/)).not.toBeInTheDocument()
  })

  it('leads to the home page from any link', async () => {
    window.history.replaceState(null, '', '/#history')
    fakeServer()
    renderWithQuery(<App />)

    fireEvent.click(screen.getByRole('heading', { name: 'Flowstate' }))
    expect(await screen.findByRole('button', { name: 'Start' })).toBeVisible()
  })

  it('makes way for a session that is still running', async () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(startSession(7, 25, 5, Date.now())),
    )
    fakeServer([makeSession({ id: 7, ended_at: null })])
    renderWithQuery(<App />)

    expect(await screen.findByRole('timer')).toBeVisible()
    expect(screen.queryByText(/Room to breathe/)).not.toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Finish session' }))
    expect(await screen.findByRole('button', { name: 'Start' })).toBeVisible()
    expect(screen.queryByText(/Room to breathe/)).not.toBeInTheDocument()
  })
})
