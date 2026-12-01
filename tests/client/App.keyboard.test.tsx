// @vitest-environment jsdom
// Where the keyboard, and so a screen reader, is taken

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../../client/App'
import { WELCOME_STORAGE_KEY } from '../../client/lib/welcomeStorage'
import { resetAuth } from '../helpers/fakeAuth0'
import { START_BUTTON } from '../helpers/labels'
import { mockFetch } from '../helpers/mockFetch'
import { renderWithQuery } from '../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../helpers/fakeAuth0'))
vi.mock('../../client/lib/audio', () => import('../helpers/silentAudio'))

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  resetAuth()
  mockFetch(() => ({ body: [] }))
})

afterEach(() => resetAuth())

it.each(['Flows', 'History', 'Insights'])(
  'goes to the new page when %s is opened',
  async (page) => {
    const user = userEvent.setup()
    renderWithQuery(<App />)
    await user.click(screen.getByRole('link', { name: page }))

    expect(screen.getByRole('main')).toHaveFocus()
  },
)

it('stays put when the app first opens', () => {
  renderWithQuery(<App />)

  expect(screen.getByRole('main')).not.toHaveFocus()
})

it('can skip past the menu, without leaving the page', async () => {
  window.history.replaceState(null, '', '/#history')
  const user = userEvent.setup()
  renderWithQuery(<App />)
  await user.tab()
  expect(
    screen.getByRole('link', { name: 'Skip to main content' }),
  ).toHaveFocus()
  await user.keyboard('{Enter}')

  expect(screen.getByRole('main')).toHaveFocus()
  expect(window.location.hash).toBe('#history')
})

it('can start, pause and finish a session, with no mouse', async () => {
  const user = userEvent.setup()
  renderWithQuery(<App />)
  screen.getByRole('button', { name: START_BUTTON }).focus()
  await user.keyboard('{Enter}')

  expect(screen.getByRole('button', { name: 'Pause session' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Resume session' })).toHaveFocus()
  await user.tab()
  await user.keyboard('{Enter}')

  expect(
    await screen.findByRole('button', { name: START_BUTTON }),
  ).toHaveFocus()
})

it('opens the Session page for an address it does not know', () => {
  window.history.replaceState(null, '', '/#nowhere')
  renderWithQuery(<App />)

  expect(screen.getByRole('button', { name: START_BUTTON })).toBeVisible()
})
