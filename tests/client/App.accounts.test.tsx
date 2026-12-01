// @vitest-environment jsdom
// Pseudocode:
//   two people use the same browser, one after the other, without a reload
//   -> the second never sees anything of the first's, even while their own
//      is still loading

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../client/App'
import { WELCOME_STORAGE_KEY } from '../../client/lib/welcomeStorage'
import { resetAuth, signIn } from '../helpers/fakeAuth0'
import { makeFlow, makeSession } from '../helpers/fixtures'

vi.mock('@auth0/auth0-react', () => import('../helpers/fakeAuth0'))
vi.mock('../../client/lib/audio', () => import('../helpers/silentAudio'))

const ALICE = {
  '/api/v1/sessions': [makeSession({ id: 1, flow_name: "Alice's session" })],
  '/api/v1/flows': [makeFlow({ id: 1, name: "Alice's flow" })],
  '/api/v1/profile': { display_name: 'Alice Lee', picture_url: null },
}
const BOB = {
  '/api/v1/sessions': [makeSession({ id: 2, flow_name: "Bob's session" })],
  '/api/v1/flows': [makeFlow({ id: 2, name: "Bob's flow" })],
  '/api/v1/profile': { display_name: 'Bob Moe', picture_url: null },
}

// Answers by whose token was sent, and can keep Bob waiting
function fakeServer() {
  let letBobThrough = () => {}
  const bobsTurn = new Promise<void>((resolve) => (letBobThrough = resolve))
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const { Authorization } = init.headers as Record<string, string>
    const isBob = Authorization === 'Bearer bob-token'
    if (isBob) await bobsTurn
    const data = isBob ? BOB : ALICE
    return Response.json(data[url as keyof typeof data])
  })
  return { letBobThrough: () => letBobThrough() }
}

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const app = () => (
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  )
  const view = render(app())
  return {
    becomeBob() {
      act(() => signIn('bob-token', 'auth0|bob'))
      view.rerender(app())
    },
    signOut() {
      act(() => resetAuth())
      view.rerender(app())
    },
  }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  sessionStorage.setItem(WELCOME_STORAGE_KEY, 'seen')
  signIn('alice-token', 'auth0|alice')
})

afterEach(() => resetAuth())

describe.each([
  ['History', "Alice's session", "Bob's session"],
  ['Flows', "Alice's flow", "Bob's flow"],
  ['Profile', 'Alice Lee', 'Bob Moe'],
])('%s', (page, ofAlice, ofBob) => {
  it('never shows one person what belongs to another', async () => {
    const { letBobThrough } = fakeServer()
    const user = userEvent.setup()
    const { becomeBob } = renderApp()
    await user.click(await screen.findByRole('link', { name: page }))
    expect(await screen.findByText(ofAlice)).toBeInTheDocument()

    becomeBob()
    expect(screen.queryByText(ofAlice)).not.toBeInTheDocument()

    letBobThrough()
    expect(await screen.findByText(ofBob)).toBeInTheDocument()
    expect(screen.queryByText(ofAlice)).not.toBeInTheDocument()
  })

  it('shows nothing of theirs after they sign out', async () => {
    fakeServer()
    const user = userEvent.setup()
    const { signOut } = renderApp()
    await user.click(await screen.findByRole('link', { name: page }))
    await screen.findByText(ofAlice)

    signOut()
    await waitFor(() =>
      expect(screen.queryByText(ofAlice)).not.toBeInTheDocument(),
    )
  })
})
