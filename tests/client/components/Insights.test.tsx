// @vitest-environment jsdom
import { screen } from '@testing-library/react'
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

  it('shows the streak, this week, average session and best time', async () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<Insights now={NOW} />)

    expect(await screen.findByText('days in a row')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Focus minutes', level: 2 }),
    ).toBeInTheDocument()
    expect(screen.getByText('1.8 h')).toBeInTheDocument()
    expect(screen.getByText('37 min')).toBeInTheDocument()
    expect(
      screen.getByText('You settle in best in the mornings.'),
    ).toBeInTheDocument()
  })

  it('shows a gentle message before there is any focus time', async () => {
    mockFetch(() => ({ body: [] }))
    renderWithQuery(<Insights now={NOW} />)

    expect(
      await screen.findByText(
        'Your rhythm will take shape after your first session.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('days in a row')).not.toBeInTheDocument()
  })

  it('invites you to start a streak when there is none', async () => {
    mockFetch(() => ({ body: [sessionAt(3, 9, 1800)] }))
    renderWithQuery(<Insights now={NOW} />)

    expect(await screen.findByText('Start a streak today')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
  })

  it('switches the chart between this week and the last 30 days', async () => {
    mockFetch(() => ({ body: sessions }))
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
  })

  it('shows a loading message while the sessions are loading', () => {
    mockFetch(() => ({ body: sessions }))
    renderWithQuery(<Insights now={NOW} />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading focus insights',
    )
  })
})
