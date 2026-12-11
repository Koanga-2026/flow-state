// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeSession } from '../../helpers/fixtures'
import { mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'
import Insights from '../../../client/components/Insights'

// Auth0 never loads in tests, so stand in a user the tests sign in
vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

// Dates are built in local time so the tests pass in any time zone
const NOW = new Date(2026, 10, 26, 15, 0)

function sessionAt(daysAgo: number, hour: number, focusSeconds: number) {
  return makeSession({
    id: daysAgo + 1,
    started_at: new Date(2026, 10, 26 - daysAgo, hour).toISOString(),
    total_focus_seconds: focusSeconds,
  })
}

const sessions = [
  sessionAt(0, 9, 1800),
  sessionAt(1, 10, 3600),
  sessionAt(2, 19, 1200),
]

describe('Insights', () => {
  beforeEach(() => signIn())
  afterEach(() => resetAuth())

  it('is locked for a guest, with a sign in button', async () => {
    resetAuth()
    const fetchMock = mockFetch(() => ({ body: sessions }))
    const user = userEvent.setup()
    renderWithQuery(<Insights now={NOW} />)

    expect(screen.getByText('Sign in to see your rhythm')).toBeInTheDocument()
    expect(screen.queryByText(/Loading/)).not.toBeInTheDocument()
    expect(screen.queryByText('days in a row')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(fakeAuth.loginWithRedirect).toHaveBeenCalled()
  })

  it.each([
    [3600, '+83%'],
    [6600, 'Level'],
    [6630, 'Level'],
    [7200, '-8%'],
    [0, 'Nothing to compare with last week yet'],
  ])(
    'compares weekly focus against %i seconds last week',
    async (seconds, label) => {
      mockFetch(() => ({
        body: [...sessions, sessionAt(7, 9, seconds), sessionAt(11, 23, 3600)],
      }))
      renderWithQuery(<Insights now={NOW} />)

      const weekly = await screen.findByRole('region', { name: 'Weekly focus' })
      expect(weekly).toHaveTextContent(label)
    },
  )

  it.each([
    [13200, '50%'],
    [3300, '100%'],
  ])(
    'fills the weekly ring to match last week at %i seconds',
    async (seconds, fill) => {
      mockFetch(() => ({ body: [...sessions, sessionAt(7, 9, seconds)] }))
      const { container } = renderWithQuery(<Insights now={NOW} />)

      await screen.findByRole('region', { name: 'Weekly focus' })
      const ring = container.querySelector<HTMLElement>('.insights-ring-track')
      expect(ring?.style.backgroundImage).toContain(`var(--accent) ${fill}`)
    },
  )

  it('ranks themes by focus sessions and gives tied themes the same rank', async () => {
    mockFetch(() => ({
      body: [
        ...sessions,
        makeSession({ id: 4, theme: 'ocean' }),
        makeSession({ id: 5, theme: 'lofi' }),
        makeSession({ id: 6, theme: 'dusk', total_focus_seconds: 0 }),
      ],
    }))
    renderWithQuery(<Insights now={NOW} />)

    const ranking = await screen.findByRole('region', {
      name: 'Your favourite themes',
    })
    const rows = within(ranking).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(/#1.*Forest.*3 sessions/)
    expect(rows[1]).toHaveTextContent(/#2.*Lofi.*1 session/)
    expect(rows[2]).toHaveTextContent(/#2.*Ocean.*1 session/)
  })

  describe('ratings', () => {
    const section = () =>
      screen.findByRole('region', { name: 'How your sessions felt' })

    it('shows the average, and the best rated first', async () => {
      const flow = { flow_id: 1, flow_name: 'My beach' }
      mockFetch(() => ({
        body: [
          makeSession({ id: 5, ...flow, rating: 5 }),
          makeSession({ id: 4, ...flow, rating: 4 }),
          makeSession({ id: 3, theme: 'ocean', rating: 2 }),
          makeSession({ id: 2, theme: 'dusk', rating: null }),
        ],
      }))
      renderWithQuery(<Insights now={NOW} />)

      expect(await section()).toHaveTextContent(
        'Good 3.7 out of 5 from 3 ratings',
      )
      const rows = within(await section()).getAllByRole('listitem')
      expect(rows).toHaveLength(2)
      expect(rows[0]).toHaveTextContent(
        /Great.*My beach.*4\.5 out of 5 · 2 ratings/,
      )
      expect(rows[1]).toHaveTextContent(
        /Restless.*Ocean focus.*2\.0 out of 5 · 1 rating/,
      )
    })

    it('says how to start when nothing is rated yet', async () => {
      mockFetch(() => ({ body: sessions }))
      renderWithQuery(<Insights now={NOW} />)

      expect(await section()).toHaveTextContent(/Rate a session/)
      expect(within(await section()).queryByRole('list')).toBeNull()
    })
  })

  it('shows the streak, weekly total and average session', async () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<Insights now={NOW} />)

    expect(await screen.findByText('days in a row')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('1.8 h')).toBeInTheDocument()
    expect(screen.getByText('36 min')).toBeInTheDocument()
    expect(screen.queryByText(/you settle in best/i)).not.toBeInTheDocument()
  })

  it('shows a gentle message before there is any focus time', async () => {
    mockFetch(() => ({ body: [] }))
    renderWithQuery(<Insights now={NOW} />)

    expect(
      await screen.findByText(/Your rhythm will take shape/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Start a session' }),
    ).toHaveAttribute('href', '#home')
    expect(screen.queryByText('days in a row')).not.toBeInTheDocument()
  })

  it('invites you to start a streak when there is none', async () => {
    mockFetch(() => ({ body: [sessionAt(3, 9, 1800)] }))
    renderWithQuery(<Insights now={NOW} />)

    expect(await screen.findByText('Start a streak today')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
  })

  it('switches the chart between this week and the last 30 days', async () => {
    mockFetch(() => ({
      body: [...sessions, sessionAt(4, 23, 2400), sessionAt(30, 23, 3000)],
    }))
    const user = userEvent.setup()
    const { container } = renderWithQuery(<Insights now={NOW} />)

    const thisWeek = await screen.findByRole('button', { name: 'This week' })
    expect(thisWeek).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelectorAll('.focus-column')).toHaveLength(7)
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Focus minutes this week, 110 minutes in total',
    )

    await user.click(screen.getByRole('button', { name: '30 days' }))
    expect(container.querySelectorAll('.focus-column')).toHaveLength(30)
    expect(thisWeek).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Focus minutes the last 30 days, 150 minutes in total',
    )

    await user.click(screen.getByRole('button', { name: 'View as table' }))
    expect(screen.getAllByRole('row')).toHaveLength(31)
    expect(screen.getByRole('cell', { name: '40' })).toBeInTheDocument()
  })

  it('shows a loading message while the sessions are loading', () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<Insights now={NOW} />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading focus insights',
    )
  })
})
