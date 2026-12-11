// @vitest-environment jsdom

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Profile from '../../../client/components/Profile'
import { prepareProfilePicture } from '../../../client/lib/profilePicture'
import { DEFAULT_PROFILE_PICTURE } from '../../../models/user'
import type { UserProfile } from '../../../models/user'
import { resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeSession } from '../../helpers/fixtures'
import { bodyOf, mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))
// jsdom cannot open pictures, so each test says what comes of one
vi.mock('../../../client/lib/profilePicture', () => ({
  prepareProfilePicture: vi.fn(),
}))

const PHOTO = new File(['photo'], 'me.png', { type: 'image/png' })
const READY_PICTURE = 'data:image/jpeg;base64,/9j//9k='
const NOW = new Date(2026, 10, 26, 15)

type Reply = { status?: number; body?: unknown }

// A tiny fake API that remembers the profile, until a test breaks a method
function setup(saved: Partial<UserProfile> = {}, sessions = [makeSession()]) {
  let profile: UserProfile = {
    display_name: 'Alice',
    picture_url: null,
    ...saved,
  }
  const failures = new Map<string, Reply>()
  const fetchMock = mockFetch((url, init) => {
    const method = init.method ?? 'GET'
    if (url === '/api/v1/sessions') {
      return failures.get('sessions') ?? { body: sessions }
    }
    const failure = failures.get(method)
    if (failure) return failure
    if (method === 'PATCH') profile = bodyOf(init) as UserProfile
    return { body: profile }
  })
  const saves = () =>
    fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'PATCH')
      .map(([, init]) => bodyOf(init))
  return {
    fetchMock,
    saves,
    failures,
    show: () => renderWithQuery(<Profile now={NOW} />),
    user: userEvent.setup({ applyAccept: false }),
  }
}

async function edit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Edit profile' }))
}

const SERVER_DOWN = { status: 500, body: { message: 'Could not save that' } }
const saveButton = () => screen.getByRole('button', { name: /Save profile/ })
const pictureInput = () => screen.getByLabelText('Choose a profile picture')

beforeEach(() => signIn())
afterEach(() => resetAuth())

describe('for a guest', () => {
  it('asks them to sign in, and loads nothing', () => {
    resetAuth()
    const { show, fetchMock } = setup()
    show()

    expect(screen.getByText('Sign in to see your profile')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeVisible()
    expect(screen.queryByText('Your stats')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('editing', () => {
  it('saves a new name, and keeps the picture', async () => {
    const picture_url = 'https://example.com/alice.jpg'
    const { show, user, saves } = setup({ picture_url })
    show()
    await edit(user)
    const name = screen.getByLabelText('Display name')
    expect(name).toHaveValue('Alice')
    await user.clear(name)
    await user.type(name, 'Alice Lee')
    await user.click(saveButton())

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
    expect(saves()).toEqual([{ display_name: 'Alice Lee', picture_url }])
    expect(screen.getByRole('heading', { name: 'Alice Lee' })).toBeVisible()
  })

  it('hides Sign out while editing, so it is not pressed by mistake', async () => {
    const { show, user } = setup()
    show()
    await edit(user)
    expect(
      screen.queryByRole('button', { name: 'Sign out' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })

  it('keeps everything as it was when cancelled', async () => {
    const { show, user, saves } = setup()
    show()
    await edit(user)
    await user.type(screen.getByLabelText('Display name'), ' changed')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByLabelText('Display name')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Alice' })).toBeVisible()
    expect(saves()).toEqual([])
  })

  it('says why a save failed, and keeps what was typed', async () => {
    const { show, user, failures } = setup()
    failures.set('PATCH', SERVER_DOWN)
    show()
    await edit(user)
    await user.type(screen.getByLabelText('Display name'), ' Lee')
    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save that',
    )
    expect(screen.getByLabelText('Display name')).toHaveValue('Alice Lee')
    expect(saveButton()).toBeEnabled()

    failures.clear()
    await user.click(saveButton())
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
  })

  it('forgets an old error when editing starts again', async () => {
    const { show, user, failures } = setup()
    failures.set('PATCH', SERVER_DOWN)
    show()
    await edit(user)
    await user.click(saveButton())
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await edit(user)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('saves once, however often it is clicked', async () => {
    const { show, user, saves, fetchMock } = setup()
    const answer = fetchMock.getMockImplementation()!
    let letGo = () => {}
    const turn = new Promise<void>((resolve) => (letGo = resolve))
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'PATCH') await turn
      return answer(url, init)
    })
    show()
    await edit(user)
    await user.click(saveButton())
    expect(
      await screen.findByRole('button', { name: 'Saving…' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Saving…' }))

    letGo()
    await screen.findByText('Profile saved.')
    expect(saves()).toHaveLength(1)
  })

  it('moves keyboard focus to the name', async () => {
    const { show, user } = setup()
    show()
    await edit(user)

    expect(screen.getByLabelText('Display name')).toHaveFocus()
  })

  it.each(['Save profile', 'Cancel'])(
    'moves keyboard focus to the heading after %s',
    async (name) => {
      const { show, user } = setup()
      show()
      await edit(user)
      await user.click(screen.getByRole('button', { name }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Profile' })).toHaveFocus(),
      )
    },
  )
})

describe('the picture', () => {
  it('previews a new one, and saves it', async () => {
    vi.mocked(prepareProfilePicture).mockResolvedValue(READY_PICTURE)
    const { show, user, saves } = setup()
    show()
    await edit(user)
    await user.upload(pictureInput(), PHOTO)
    expect(
      await screen.findByAltText('Profile picture preview'),
    ).toHaveAttribute('src', READY_PICTURE)
    expect(saves()).toEqual([])

    await user.click(saveButton())
    await screen.findByText('Profile saved.')
    expect(saves()).toEqual([
      { display_name: 'Alice', picture_url: READY_PICTURE },
    ])
  })

  it('can be removed', async () => {
    const { show, user, saves } = setup({ picture_url: READY_PICTURE })
    show()
    await edit(user)
    await user.click(
      screen.getByRole('button', { name: 'Remove profile picture' }),
    )
    await user.click(saveButton())
    await screen.findByText('Profile saved.')

    expect(saves()).toEqual([
      { display_name: 'Alice', picture_url: DEFAULT_PROFILE_PICTURE },
    ])
  })

  it('says why one cannot be used, and keeps the old one', async () => {
    vi.mocked(prepareProfilePicture).mockRejectedValue(
      new Error('Could not open that image.'),
    )
    const { show, user } = setup({ picture_url: READY_PICTURE })
    show()
    await edit(user)
    await user.upload(pictureInput(), new File(['x'], 'notes.txt'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not open that image.',
    )
    expect(screen.getByAltText('Profile picture preview')).toHaveAttribute(
      'src',
      READY_PICTURE,
    )
  })

  it('can be chosen again after one that failed', async () => {
    vi.mocked(prepareProfilePicture)
      .mockRejectedValueOnce(new Error('Could not open that image.'))
      .mockResolvedValueOnce(READY_PICTURE)
    const { show, user, saves } = setup()
    show()
    await edit(user)
    await user.upload(pictureInput(), PHOTO)
    await screen.findByRole('alert')
    await user.upload(pictureInput(), PHOTO)
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    )
    await user.click(saveButton())

    await screen.findByText('Profile saved.')
    expect(saves()).toHaveLength(1)
  })

  it('that failed does not stop a new name being saved', async () => {
    vi.mocked(prepareProfilePicture).mockRejectedValue(
      new Error('Could not open that image.'),
    )
    const { show, user, saves } = setup()
    show()
    await edit(user)
    await user.upload(pictureInput(), PHOTO)
    await screen.findByRole('alert')
    await user.type(screen.getByLabelText('Display name'), ' Lee')
    await user.click(saveButton())

    await screen.findByText('Profile saved.')
    expect(saves()).toEqual([{ display_name: 'Alice Lee', picture_url: '' }])
  })
})

describe('loading', () => {
  it('says so when the profile cannot load, and offers no editing', async () => {
    const { show, failures } = setup()
    failures.set('GET', { status: 500, body: { message: 'Down' } })
    show()

    expect(
      await screen.findByText('Could not load your profile.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit profile' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled()
  })

  it('says so when the stats cannot load', async () => {
    const { show, failures } = setup()
    failures.set('sessions', { status: 500, body: { message: 'Down' } })
    show()

    expect(
      await screen.findByText('We couldn’t load your stats just now.'),
    ).toBeVisible()
  })
})

describe('stats', () => {
  const at = (daysAgo: number) =>
    new Date(2026, 10, 26 - daysAgo, 9).toISOString()

  it('count finished sessions with some focus, and nothing else', async () => {
    const { show } = setup({}, [
      makeSession({ id: 1, total_focus_seconds: 1800, started_at: at(0) }),
      makeSession({ id: 2, total_focus_seconds: 1800, started_at: at(1) }),
      makeSession({ id: 3, total_focus_seconds: 600, ended_at: null }),
      makeSession({ id: 4, total_focus_seconds: 0 }),
    ])
    show()

    const tile = (label: string) =>
      screen.getByText(label).closest('.stat-tile')
    expect(await screen.findByText('completed sessions')).toBeVisible()
    expect(tile('completed sessions')).toHaveTextContent(/^2/)
    expect(tile('total focus')).toHaveTextContent(/^1 h/)
    expect(tile('current streak')).toHaveTextContent(/^2 days/)
  })
})
