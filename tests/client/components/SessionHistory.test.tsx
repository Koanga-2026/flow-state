// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeSession } from '../../helpers/fixtures'
import { mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'
import SessionHistory from '../../../client/components/SessionHistory'

// Auth0 never loads in tests, so stand in a user the tests sign in
vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

const sessions = [
  makeSession({ id: 2, theme: 'ocean', total_focus_seconds: 1500 }),
  makeSession({ id: 1, total_focus_seconds: 3000 }),
]

describe('SessionHistory', () => {
  beforeEach(() => signIn())
  afterEach(() => resetAuth())

  it('is locked for a guest, with a sign in button', async () => {
    resetAuth()
    const fetchMock = mockFetch(() => ({ body: sessions }))
    const user = userEvent.setup()
    const { container } = renderWithQuery(<SessionHistory notify={vi.fn()} />)

    expect(screen.getByText('Sign in to see your history')).toBeInTheDocument()
    expect(screen.queryByText('Ocean focus')).not.toBeInTheDocument()
    expect(screen.queryByText(/Loading/)).not.toBeInTheDocument()
    expect(container.querySelector('#history-list')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(fakeAuth.loginWithRedirect).toHaveBeenCalled()
  })

  it("sends the signed-in user's token with the request", async () => {
    signIn('abc123')
    const fetchMock = mockFetch(() => ({ body: sessions }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await screen.findByText('Ocean focus')
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<
      string,
      string
    >
    expect(headers.Authorization).toBe('Bearer abc123')
  })

  it('shows a loading message, then each session', async () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Loading your sessions...')
    expect(await screen.findByText('Ocean focus')).toBeInTheDocument()
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toBeEmptyDOMElement()
    expect(document.querySelectorAll('#history-list')).toHaveLength(1)
    const session = screen.getByText('Forest focus')
    expect(session).toBeInTheDocument()
    expect(
      session
        .closest('.history-row-content')
        ?.querySelector('.history-thumbnail'),
    ).toHaveAttribute('data-scene', 'forest')
    expect(session.closest('.history-row-content')).toHaveTextContent(
      '50 min focus',
    )
    expect(session.closest('.history-row-content')).toHaveTextContent(
      '5 min planned break',
    )
    expect(session.closest('.history-row-content')).toHaveTextContent(
      '2 completed intervals',
    )
    expect(screen.queryByText(/minutes of focus/)).not.toBeInTheDocument()
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('shows seconds for a quick session, not "0 min"', async () => {
    const quick = { total_focus_seconds: 6, break_minutes: 0.1 }
    mockFetch(() => ({ body: [makeSession({ theme: 'dusk', ...quick })] }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    const row = (await screen.findByText('Dusk focus')).closest(
      '.history-row-content',
    )
    expect(row).toHaveTextContent('6 sec focus')
    expect(row).toHaveTextContent('6 sec planned break')
  })

  it("shows a flow's name and picture instead of its theme's", async () => {
    const image_url = 'https://cdn.example/beach.jpg'
    const flow = { theme: 'lofi' as const, flow_id: 1, flow_name: 'My beach' }
    mockFetch(() => ({ body: [makeSession({ ...flow, image_url })] }))
    const { container } = renderWithQuery(<SessionHistory notify={vi.fn()} />)

    expect(await screen.findByText('My beach')).toBeInTheDocument()
    expect(screen.queryByText('Lofi focus')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /^Delete My beach session from/ }),
    ).toBeInTheDocument()
    const thumbnail = container.querySelector('.history-thumbnail')
    expect(thumbnail?.getAttribute('style')).toContain(image_url)
    // The theme's picture is behind it, in case the flow's was deleted
    expect(thumbnail?.getAttribute('style')).toContain('var(--scene-image)')
  })

  it('shows how a rated session felt, and nothing extra for a skipped one', async () => {
    const flow = { flow_id: 1, flow_name: 'My beach' }
    mockFetch(() => ({
      body: [
        makeSession({ id: 3, rating: 5, reflection: 'Finished chapter one.' }),
        makeSession({ id: 2, ...flow, rating: 1 }),
        makeSession({ id: 1, theme: 'ocean', rating: null }),
      ],
    }))
    const { container } = renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await screen.findByText('Ocean focus')
    expect(screen.getByText('Finished chapter one.')).toBeVisible()
    const names = Array.from(
      container.querySelectorAll('.row-main'),
      (row) => row.textContent,
    )
    expect(names[0]).toMatch(/^Forest focus - great/)
    expect(names[1]).toMatch(/^My beach - rough/)
    expect(names[2]).toMatch(/^Ocean focus(?! -)/)
  })

  it('does not show a rhythm link in the history list', async () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await screen.findByText('Ocean focus')
    expect(
      screen.queryByRole('link', { name: /See your rhythm/ }),
    ).not.toBeInTheDocument()
  })

  it('shows a week of days at a time, then earlier days on request', async () => {
    const days = Array.from({ length: 9 }, (_, index) =>
      makeSession({
        id: index + 1,
        started_at: new Date(2026, 10, 20 - index, 9).toISOString(),
      }),
    )
    mockFetch(() => ({ body: days }))
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await screen.findAllByRole('heading', { level: 2 })
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(7)
    await user.click(screen.getByRole('button', { name: 'Show earlier days' }))
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(9)
    expect(
      screen.queryByRole('button', { name: 'Show earlier days' }),
    ).not.toBeInTheDocument()
  })

  it('shows the empty message when there are no sessions', async () => {
    mockFetch(() => ({ body: [] }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    expect(
      await screen.findByText(/No completed sessions yet/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Start a session' }),
    ).toHaveAttribute('href', '#home')
  })

  it('shows an error when the log cannot load, and tries again', async () => {
    let isDown = true
    mockFetch(() =>
      isDown ? { status: 500, body: { message: 'Down' } } : { body: [] },
    )
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn’t load your history just now.',
    )
    isDown = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(
      await screen.findByText(/No completed sessions yet/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('announces a delete while it is running', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        init?.method === 'DELETE'
          ? new Promise(() => {})
          : Promise.resolve(new Response(JSON.stringify(sessions))),
      ),
    )
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await user.click(
      await screen.findByRole('button', {
        name: /Delete Ocean focus session/,
      }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Deleting session…',
    )
    expect(
      screen.getByRole('button', { name: 'Deleting…' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Delete Forest focus session/ }),
    ).toBeDisabled()
  })

  it('marks the running session and hides its delete button', async () => {
    mockFetch(() => ({ body: [makeSession({ id: 5, ended_at: null })] }))
    renderWithQuery(<SessionHistory activeId={5} notify={vi.fn()} />)

    expect(await screen.findByText('In progress')).toBeInTheDocument()
    expect(screen.queryByText('Delete session')).not.toBeInTheDocument()
  })

  it('hides sessions abandoned before any focus time', async () => {
    mockFetch(() => ({
      body: [
        makeSession({
          id: 9,
          theme: 'dusk',
          ended_at: null,
          total_focus_seconds: 0,
        }),
        ...sessions,
      ],
    }))
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    expect(await screen.findByText('Ocean focus')).toBeInTheDocument()
    expect(screen.queryByText('Dusk focus')).not.toBeInTheDocument()
  })

  it('deletes a session after confirming, then reloads the log', async () => {
    let current = sessions
    const fetchMock = mockFetch((url, init) => {
      if (init.method === 'DELETE') {
        current = current.filter((session) => session.id !== 2)
        return { status: 204 }
      }
      return { body: current }
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    const deleteButton = await screen.findByRole('button', {
      name: /Delete Ocean focus session/,
    })
    expect(deleteButton).toBeVisible()
    expect(screen.getByText('Ocean focus').closest('details')).toBeNull()
    await user.click(deleteButton)

    await waitFor(() =>
      expect(screen.queryByText('Ocean focus')).not.toBeInTheDocument(),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/sessions/2',
      expect.objectContaining({ method: 'DELETE' }),
    )
    expect(screen.getByRole('heading', { name: 'History' })).toHaveFocus()
  })

  it('keeps the session when the delete is cancelled', async () => {
    const fetchMock = mockFetch(() => ({ body: sessions }))
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={vi.fn()} />)

    await user.click(await screen.findByText('Ocean focus'))
    await user.click(screen.getAllByText('Delete session')[0])

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reports a failed delete', async () => {
    mockFetch((url, init) =>
      init.method === 'DELETE'
        ? { status: 500, body: { message: 'Could not delete your session' } }
        : { body: sessions },
    )
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const notify = vi.fn()
    const user = userEvent.setup()
    renderWithQuery(<SessionHistory notify={notify} />)

    await user.click(await screen.findByText('Ocean focus'))
    await user.click(screen.getAllByText('Delete session')[0])

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not delete your session'),
    )
  })
})
