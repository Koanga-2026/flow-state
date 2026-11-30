// @vitest-environment jsdom
import type { User } from '@auth0/auth0-react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Header from '../../../client/components/Header'

// A stand-in for Auth0 so tests control who is signed in
interface FakeAuth {
  isLoading: boolean
  isAuthenticated: boolean
  user?: User
  loginWithRedirect: () => void
  logout: (options: unknown) => void
}

const auth: FakeAuth = {
  isLoading: false,
  isAuthenticated: false,
  loginWithRedirect: vi.fn(),
  logout: vi.fn(),
}
vi.mock('@auth0/auth0-react', () => ({ useAuth0: () => auth }))

function setup(isSessionActive = false) {
  render(<Header isSessionActive={isSessionActive} page="home" />)
  return { user: userEvent.setup() }
}

describe('Header', () => {
  beforeEach(() => {
    auth.isLoading = false
    auth.isAuthenticated = false
    auth.user = undefined
    auth.loginWithRedirect = vi.fn()
    auth.logout = vi.fn()
  })

  it('shows the Flowstate name once, with the symbol hidden from screen readers', () => {
    setup()

    const wordmark = screen.getByText('Flowstate')
    expect(wordmark.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows Sign in when signed out and sends you to Auth0', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(auth.loginWithRedirect).toHaveBeenCalledOnce()
    expect(
      screen.queryByRole('button', { name: 'Sign out' }),
    ).not.toBeInTheDocument()
  })

  it('shows your name and Sign out when signed in', async () => {
    auth.isAuthenticated = true
    auth.user = { given_name: 'Brandon', picture: 'https://example.com/me.png' }
    const { user } = setup()

    expect(screen.getByText('Brandon')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sign in' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(auth.logout).toHaveBeenCalledWith({
      logoutParams: { returnTo: window.location.origin },
    })
  })

  it('falls back to the nickname when there is no first name', () => {
    auth.isAuthenticated = true
    auth.user = { nickname: 'brandon.b' }
    setup()

    expect(screen.getByText('brandon.b')).toBeInTheDocument()
  })

  it('shows no sign-in buttons while Auth0 is still loading', () => {
    auth.isLoading = true
    setup()

    expect(
      screen.queryByRole('button', { name: /Sign (in|out)/ }),
    ).not.toBeInTheDocument()
  })

  it('hides sign-in buttons during a session so the timer is not lost', () => {
    setup(true)

    expect(
      screen.queryByRole('button', { name: /Sign (in|out)/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Sound (on|off)/ }),
    ).not.toBeInTheDocument()
  })
})
