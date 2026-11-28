// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeSession } from '../../helpers/fixtures'
import { mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'
import Intro from '../../../client/components/Intro'

// Auth0 never loads in tests, so stand in a user the tests sign in
vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

// Intro uses the real clock, so build sessions at noon today and on the
// days before, which stay on the right days whatever the time is now
function sessionDaysAgo(daysAgo: number, focusSeconds = 1500) {
  const today = new Date()
  const started = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysAgo,
    12,
  )
  return makeSession({
    id: daysAgo + 1,
    started_at: started.toISOString(),
    total_focus_seconds: focusSeconds,
  })
}

describe('Intro', () => {
  beforeEach(() => signIn())
  afterEach(() => resetAuth())

  it('shows "Find your rhythm" to a guest, without loading sessions', () => {
    resetAuth()
    const fetchMock = mockFetch(() => ({ body: [sessionDaysAgo(0)] }))
    renderWithQuery(<Intro />)

    expect(screen.getByText('FIND YOUR RHYTHM')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the streak above the heading, linking to the rhythm section', async () => {
    mockFetch(() => ({
      body: [sessionDaysAgo(0), sessionDaysAgo(1), sessionDaysAgo(2)],
    }))
    renderWithQuery(<Intro />)

    const badge = await screen.findByRole('link', { name: '3 days in a row' })
    expect(badge).toHaveAttribute('href', '#rhythm')
  })

  it('shows "Find your rhythm" when there is no streak', async () => {
    mockFetch(() => ({ body: [sessionDaysAgo(3)] }))
    renderWithQuery(<Intro />)

    expect(await screen.findByText('FIND YOUR RHYTHM')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
