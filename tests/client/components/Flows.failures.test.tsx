// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Flows from '../../../client/components/Flows'
import { resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeFlow } from '../../helpers/fixtures'
import { bodyOf, mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))
// jsdom cannot draw pictures, so stand in the smaller copy
vi.mock('../../../client/lib/preparePicture', () => ({
  default: vi.fn(async () => new Blob(['small'])),
}))

const PICTURE = new File(['big'], 'beach.png', { type: 'image/png' })
const SONG = new File(['la'], 'song.mp3', { type: 'audio/mpeg' })

type Reply = { status?: number; body?: unknown }

// Pseudocode: an API with one flow, until a test breaks or holds one route
//   failures: 'POST /api/v1/flows' -> the reply to give instead
function setup(isDisabled = false) {
  const failures = new Map<string, Reply>()
  const held = new Map<string, Promise<void>>()
  const fetchMock = mockFetch((url, init) => {
    const route = `${init.method ?? 'GET'} ${url}`
    const failure = failures.get(route)
    if (failure) return failure
    if (url.includes('/uploads/')) {
      const kind = url.split('/').pop()
      return { status: 201, body: { url: `https://cdn.example/${kind}` } }
    }
    if (init.method === 'POST') return { status: 201, body: makeFlow() }
    if (init.method) return init.method === 'GET' ? list() : { status: 204 }
    return list()
  })
  const list = () => ({ body: [makeFlow()] })
  const answer = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation(async (url, init) => {
    await held.get(`${init?.method ?? 'GET'} ${url}`)
    return answer(url, init)
  })
  const props = { isDisabled, notify: vi.fn(), onUse: vi.fn() }
  renderWithQuery(<Flows {...props} />)
  const callsTo = (route: string) =>
    fetchMock.mock.calls.filter(
      ([url, init]) => `${init?.method ?? 'GET'} ${url}` === route,
    )
  const takenBack = () =>
    callsTo('DELETE /api/v1/uploads').map(([, init]) => bodyOf(init))
  function hold(route: string) {
    let letGo = () => {}
    held.set(route, new Promise((resolve) => (letGo = resolve)))
    return () => letGo()
  }
  const user = userEvent.setup({ applyAccept: false })
  return { ...props, failures, callsTo, takenBack, hold, user }
}

async function startNewFlow(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'New flow' }))
  await user.type(screen.getByLabelText('Name'), 'Beach')
}

const DOWN = { status: 500, body: { message: 'Could not do that' } }
const FLOWS = '/api/v1/flows'

beforeEach(() => signIn())
afterEach(() => resetAuth())

describe('saving a flow', () => {
  it('happens once, however often it is clicked', async () => {
    const { user, hold, callsTo, notify } = setup()
    const letGo = hold(`POST ${FLOWS}`)
    await startNewFlow(user)
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    const saving = await screen.findByRole('button', { name: 'Saving…' })
    expect(saving).toBeDisabled()
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await user.click(saving)

    letGo()
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Flow saved.'))
    expect(callsTo(`POST ${FLOWS}`)).toHaveLength(1)
  })

  it.each([
    ['music', 'picture'],
    ['picture', 'music'],
  ])('saves nothing when its %s cannot be uploaded', async (kind, other) => {
    const { user, failures, callsTo, notify, takenBack } = setup()
    const route = `/api/v1/uploads/${kind}`
    failures.set(`POST ${route}`, DOWN)
    await startNewFlow(user)
    await user.upload(screen.getByLabelText('Choose picture'), PICTURE)
    await user.upload(screen.getByLabelText('Choose music'), SONG)
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not do that'),
    )
    expect(callsTo(`POST ${FLOWS}`)).toHaveLength(0)
    expect(takenBack()).toEqual([{ url: `https://cdn.example/${other}` }])
    expect(screen.getByLabelText('Name')).toHaveValue('Beach')
    expect(screen.getByText('beach.png')).toBeVisible()
    expect(screen.getByText('song.mp3')).toBeVisible()
  })

  async function saveWithFiles(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await startNewFlow(user)
    await user.upload(screen.getByLabelText('Choose picture'), PICTURE)
    await user.upload(screen.getByLabelText('Choose music'), SONG)
    await user.click(screen.getByRole('button', { name: 'Save flow' }))
  }

  it('takes both files back when the flow itself cannot be saved', async () => {
    const { user, failures, notify, takenBack } = setup()
    failures.set(`POST ${FLOWS}`, DOWN)
    await saveWithFiles(user)

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not do that'),
    )
    expect(takenBack()).toHaveLength(2)
    expect(takenBack()).toEqual(
      expect.arrayContaining([
        { url: 'https://cdn.example/music' },
        { url: 'https://cdn.example/picture' },
      ]),
    )
  })

  it('says why saving failed, even if a file cannot be taken back', async () => {
    const { user, failures, notify } = setup()
    failures.set(`POST ${FLOWS}`, DOWN)
    failures.set('DELETE /api/v1/uploads', {
      status: 500,
      body: { message: 'Could not delete your file' },
    })
    await saveWithFiles(user)

    await waitFor(() => expect(notify).toHaveBeenCalledTimes(1))
    expect(notify).toHaveBeenCalledWith('Could not do that')
    expect(
      screen.getByText('Could not do that', { selector: '.flow-form p' }),
    ).toBeVisible()
  })

  it('takes nothing back when it works', async () => {
    const { user, notify, takenBack } = setup()
    await saveWithFiles(user)

    await waitFor(() => expect(notify).toHaveBeenCalledWith('Flow saved.'))
    expect(takenBack()).toEqual([])
  })

  it('keeps the changes when an edit cannot be saved', async () => {
    const { user, failures, notify } = setup()
    failures.set(`PATCH ${FLOWS}/1`, DOWN)
    await user.click(
      await screen.findByRole('button', { name: 'Edit Morning writing' }),
    )
    await user.type(screen.getByLabelText('Name'), ' more')
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not do that'),
    )
    expect(screen.getByLabelText('Name')).toHaveValue('Morning writing more')
  })
})

describe('deleting a flow', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  it('says so when it fails, and the flow stays', async () => {
    const { user, failures, notify } = setup()
    failures.set(`DELETE ${FLOWS}/1`, DOWN)
    await user.click(
      await screen.findByRole('button', { name: 'Delete Morning writing' }),
    )

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not do that'),
    )
    expect(screen.getByText('Morning writing')).toBeVisible()
    expect(screen.getByRole('button', { name: /^Delete/ })).toBeEnabled()
  })

  it('locks its row until it is done', async () => {
    const { user, hold, onUse } = setup()
    const letGo = hold(`DELETE ${FLOWS}/1`)
    await user.click(
      await screen.findByRole('button', { name: 'Delete Morning writing' }),
    )

    const row = await screen.findByRole('listitem')
    for (const button of within(row).getAllByRole('button')) {
      expect(button).toBeDisabled()
    }
    expect(onUse).not.toHaveBeenCalled()
    letGo()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Use/ })).toBeEnabled(),
    )
  })
})

it('cannot be used while another session is starting', async () => {
  const { user, onUse } = setup(true)
  const use = await screen.findByRole('button', { name: /^Use/ })

  expect(use).toBeDisabled()
  await user.click(use)
  expect(onUse).not.toHaveBeenCalled()
})

describe('choosing files', () => {
  it('refuses a picture that is not one', async () => {
    const { user } = setup()
    await startNewFlow(user)
    await user.upload(screen.getByLabelText('Choose picture'), SONG)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please choose a picture.',
    )
    expect(screen.getAllByText("The theme's")).toHaveLength(2)
  })

  it('keeps a good choice when a bad one follows', async () => {
    const { user } = setup()
    await startNewFlow(user)
    await user.upload(screen.getByLabelText('Choose music'), SONG)
    await user.upload(screen.getByLabelText('Choose music'), PICTURE)

    expect(screen.getByRole('alert')).toHaveTextContent(/MP3, M4A or WAV/)
    expect(screen.getByText('song.mp3')).toBeVisible()
  })

  it('uploads nothing that was removed again', async () => {
    const { user, callsTo, notify } = setup()
    await startNewFlow(user)
    await user.upload(screen.getByLabelText('Choose music'), SONG)
    await user.click(screen.getByRole('button', { name: 'Remove music' }))
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    await waitFor(() => expect(notify).toHaveBeenCalledWith('Flow saved.'))
    expect(callsTo('POST /api/v1/uploads/music')).toHaveLength(0)
  })
})
