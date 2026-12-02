// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Flows from '../../../client/components/Flows'
import type { Flow } from '../../../models/flow'
import { resetAuth, signIn } from '../../helpers/fakeAuth0'
import { makeFlow } from '../../helpers/fixtures'
import { bodyOf, mockFetch } from '../../helpers/mockFetch'
import { renderWithQuery } from '../../helpers/renderWithQuery'

vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

// jsdom cannot draw pictures, so stand in the smaller copy
const jpeg = new Blob(['small'], { type: 'image/jpeg' })
vi.mock('../../../client/lib/preparePicture', () => ({
  default: vi.fn(async () => jpeg),
}))

const PICTURE = new File(['big'], 'beach.png', { type: 'image/png' })
const SONG = new File(['la'], 'song.mp3', { type: 'audio/mpeg' })

// A tiny fake API that remembers flows in memory
function setup(initial: Flow[] = [makeFlow()]) {
  let flows = [...initial]
  const fetchMock = mockFetch((url, init) => {
    const id = Number(url.split('/').pop())
    if (url.startsWith('/api/v1/uploads/')) {
      const kind = url.split('/').pop()
      return { status: 201, body: { url: `https://cdn.example/${kind}` } }
    }
    if (init.method === 'POST') {
      const created = makeFlow({ ...(bodyOf(init) as object), id: 99 })
      flows = [created, ...flows]
      return { status: 201, body: created }
    }
    if (init.method === 'PATCH') {
      flows = flows.map((flow) =>
        flow.id === id ? { ...flow, ...(bodyOf(init) as object) } : flow,
      )
      return { status: 204 }
    }
    if (init.method === 'DELETE') {
      flows = flows.filter((flow) => flow.id !== id)
      return { status: 204 }
    }
    return { body: flows }
  })
  const props = { notify: vi.fn(), onUse: vi.fn() }
  renderWithQuery(<Flows {...props} />)
  const callsTo = (method: string) =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === method)
  return { ...props, fetchMock, callsTo, user: userEvent.setup() }
}

beforeEach(() => signIn())
afterEach(() => resetAuth())

describe('Flows', () => {
  it('lists each flow with its theme and lengths', async () => {
    const { fetchMock } = setup()

    const row = await screen.findByRole('listitem')
    expect(row).toHaveTextContent('Morning writing')
    expect(row).toHaveTextContent('Ocean · 40 min focus · 8 min break')
    const headers = fetchMock.mock.calls[0][1]?.headers
    expect(headers).toMatchObject({ Authorization: 'Bearer test-token' })
  })

  it('says so when there are no flows yet', async () => {
    setup([])

    expect(await screen.findByText(/No flows yet/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'New flow' })).toBeVisible()
  })

  it('creates a flow and shows it in the list', async () => {
    const { user, callsTo, notify } = setup([])

    await user.click(await screen.findByRole('button', { name: 'New flow' }))
    expect(screen.getByRole('heading', { name: 'New Flow' })).toBeVisible()
    const name = screen.getByLabelText('Name')
    expect(name).toHaveFocus()
    await user.type(name, ' Evening reading ')
    await user.click(screen.getByRole('button', { name: 'Dusk' }))
    await user.click(screen.getByRole('button', { name: /Deep/ }))
    const rest = screen.getByLabelText(/Break time/)
    await user.clear(rest)
    await user.type(rest, '12')
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    expect(await screen.findByText('Evening reading')).toBeVisible()
    expect(bodyOf(callsTo('POST')[0][1])).toEqual({
      name: 'Evening reading',
      focus_minutes: 50,
      break_minutes: 12,
      theme: 'dusk',
    })
    expect(notify).toHaveBeenCalledWith('Flow saved.')
    expect(screen.getByRole('heading', { name: 'Flows' })).toHaveFocus()
  })

  it('does not save a name made only of spaces', async () => {
    const { user, callsTo } = setup([])

    await user.click(await screen.findByRole('button', { name: 'New flow' }))
    await user.type(screen.getByLabelText('Name'), '   ')
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    expect(callsTo('POST')).toHaveLength(0)
    expect(screen.getByLabelText('Name')).toHaveFocus()
  })

  it('edits a flow, starting from what was saved', async () => {
    const { user, callsTo } = setup()

    await user.click(
      await screen.findByRole('button', { name: 'Edit Morning writing' }),
    )
    const name = screen.getByLabelText('Name')
    expect(name).toHaveValue('Morning writing')
    expect(screen.getByLabelText(/Focus time/)).toHaveValue(40)
    expect(screen.getByRole('button', { name: 'Ocean' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.clear(name)
    await user.type(name, 'Late writing')
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    expect(await screen.findByText('Late writing')).toBeVisible()
    expect(callsTo('PATCH')[0][0]).toBe('/api/v1/flows/1')
  })

  it('cancels without saving', async () => {
    const { user, callsTo } = setup()

    await user.click(
      await screen.findByRole('button', { name: 'Edit Morning writing' }),
    )
    await user.type(screen.getByLabelText('Name'), ' changed')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByText('Morning writing')).toBeVisible()
    expect(callsTo('PATCH')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Flows' })).toHaveFocus()
  })

  it('deletes a flow only after you confirm', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    const { user, callsTo, notify } = setup()
    const row = await screen.findByRole('listitem')
    const deleteButton = within(row).getByRole('button', {
      name: 'Delete Morning writing',
    })

    await user.click(deleteButton)
    expect(callsTo('DELETE')).toHaveLength(0)

    confirm.mockReturnValueOnce(true)
    await user.click(deleteButton)
    expect(await screen.findByText(/No flows yet/)).toBeVisible()
    expect(callsTo('DELETE')[0][0]).toBe('/api/v1/flows/1')
    expect(notify).toHaveBeenCalledWith('Flow deleted.')
  })

  it('hands the chosen flow over to use', async () => {
    const { user, onUse } = setup()

    await user.click(
      await screen.findByRole('button', { name: 'Use Morning writing' }),
    )

    expect(onUse).toHaveBeenCalledWith(makeFlow())
  })

  it('keeps what you typed when saving fails', async () => {
    const { user, notify } = setup([])
    await user.click(await screen.findByRole('button', { name: 'New flow' }))
    mockFetch(() => ({
      status: 500,
      body: { message: 'Could not save your flow' },
    }))
    await user.type(screen.getByLabelText('Name'), 'Evening reading')
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith('Could not save your flow'),
    )
    expect(screen.getByLabelText('Name')).toHaveValue('Evening reading')
  })

  it('uploads a picture and music, then saves the flow with them', async () => {
    const { user, callsTo } = setup([])
    await user.click(await screen.findByRole('button', { name: 'New flow' }))
    await user.type(screen.getByLabelText('Name'), 'Beach')
    await user.upload(screen.getByLabelText('Choose picture'), PICTURE)
    await user.upload(screen.getByLabelText('Choose music'), SONG)
    expect(screen.getByText('beach.png')).toBeVisible()
    expect(screen.getByText('song.mp3')).toBeVisible()
    expect(callsTo('POST')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    expect(await screen.findByText(/your music/)).toBeVisible()
    const uploads = callsTo('POST').slice(0, 2)
    expect(uploads.map(([url]) => url).sort()).toEqual([
      '/api/v1/uploads/music',
      '/api/v1/uploads/picture',
    ])
    for (const [url, init] of uploads) {
      expect(init?.body).toBe(url.endsWith('music') ? SONG : jpeg)
      expect(init?.headers).toMatchObject({
        Authorization: 'Bearer test-token',
      })
    }
    expect(bodyOf(callsTo('POST')[2][1])).toMatchObject({
      name: 'Beach',
      image_url: 'https://cdn.example/picture',
      audio_url: 'https://cdn.example/music',
    })
  })

  it('leaves saved files alone, and removes only what you remove', async () => {
    const flow = makeFlow({
      image_url: 'https://cdn.example/a.jpg',
      audio_url: 'https://cdn.example/a.mp3',
    })
    const { user, callsTo } = setup([flow])
    await user.click(
      await screen.findByRole('button', { name: 'Edit Morning writing' }),
    )
    expect(screen.getByText('Your picture')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Remove music' }))
    await user.click(screen.getByRole('button', { name: 'Save flow' }))

    await waitFor(() => expect(callsTo('PATCH')).toHaveLength(1))
    const body = bodyOf(callsTo('PATCH')[0][1])
    expect(body).toMatchObject({ audio_url: null })
    expect(body).not.toHaveProperty('image_url')
    expect(callsTo('POST')).toHaveLength(0)
  })

  it.each([
    [
      'music that is too big',
      () => {
        const big = new File(['la'], 'big.mp3', { type: 'audio/mpeg' })
        Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
        return big
      },
      /over 20 MB/,
    ],
    ['a file that is not music', () => new File(['a'], 'a.txt'), /MP3, M4A/],
  ])('refuses %s', async (_, makeFile, message) => {
    const { callsTo } = setup([])
    const user = userEvent.setup({ applyAccept: false })
    await user.click(await screen.findByRole('button', { name: 'New flow' }))
    await user.upload(screen.getByLabelText('Choose music'), makeFile())

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getAllByText("The theme's")).toHaveLength(2)
    expect(callsTo('POST')).toHaveLength(0)
  })

  it('says so when the flows cannot load', async () => {
    mockFetch(() => ({ status: 500, body: { message: 'Down' } }))
    renderWithQuery(<Flows notify={vi.fn()} onUse={vi.fn()} />)

    expect(
      await screen.findByText('We couldn’t load your flows just now.'),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
  })

  it('asks a guest to sign in, without loading anything', () => {
    resetAuth()
    const { fetchMock } = setup()

    expect(screen.getByText('Sign in to make your own flows')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'New flow' }),
    ).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
