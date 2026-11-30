// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Welcome, {
  SHOW_MS,
  SHOW_MS_REDUCED,
} from '../../../client/components/Welcome'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => vi.useRealTimers())

function setup(isLeaving = false) {
  const onEnter = vi.fn()
  const view = render(<Welcome isLeaving={isLeaving} onEnter={onEnter} />)
  const page = view.container.querySelector('.welcome')!
  return { ...view, onEnter, page }
}

function swipe(page: Element, from: number[], to: number[], fingers = 1) {
  const start = { clientX: from[0], clientY: from[1] }
  fireEvent.touchStart(page, { touches: Array(fingers).fill(start) })
  fireEvent.touchEnd(page, {
    changedTouches: [{ clientX: to[0], clientY: to[1] }],
  })
}

describe('Welcome', () => {
  it('names the app, with nothing you have to press', () => {
    setup()

    expect(screen.getByRole('heading', { name: 'Flowstate' })).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('plays, then enters by itself, once', () => {
    const { onEnter } = setup()

    act(() => vi.advanceTimersByTime(SHOW_MS - 1))
    expect(onEnter).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onEnter).toHaveBeenCalledOnce()
    act(() => vi.advanceTimersByTime(SHOW_MS * 2))
    expect(onEnter).toHaveBeenCalledOnce()
  })

  it('keeps its time when the app re-renders', () => {
    const { rerender } = setup()
    const latest = vi.fn()

    act(() => vi.advanceTimersByTime(SHOW_MS - 1))
    rerender(<Welcome isLeaving={false} onEnter={latest} />)
    act(() => vi.advanceTimersByTime(1))
    expect(latest).toHaveBeenCalledOnce()
  })

  it('moves on sooner with reduced motion, as nothing is playing', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { onEnter } = setup()

    act(() => vi.advanceTimersByTime(SHOW_MS_REDUCED))
    expect(onEnter).toHaveBeenCalledOnce()
  })

  it('can be skipped with a click anywhere', () => {
    const { onEnter } = setup()
    fireEvent.click(screen.getByRole('heading', { name: 'Flowstate' }))

    expect(onEnter).toHaveBeenCalledOnce()
  })

  it.each(['Enter', ' ', 'Escape'])('can be skipped with "%s"', (key) => {
    const { onEnter } = setup()
    fireEvent.keyDown(window, { key })

    expect(onEnter).toHaveBeenCalledOnce()
  })

  it('leaves other keys alone', () => {
    const { onEnter } = setup()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(onEnter).not.toHaveBeenCalled()
  })

  it('can be skipped with a swipe up', () => {
    const { onEnter, page } = setup()
    swipe(page, [100, 500], [110, 380])

    expect(onEnter).toHaveBeenCalledOnce()
  })

  it.each([
    ['down', [100, 300], [100, 500], 1],
    ['sideways', [100, 500], [300, 440], 1],
    ['too short', [100, 500], [100, 470], 1],
    ['with two fingers', [100, 500], [100, 300], 2],
  ])('ignores a swipe %s', (_, from, to, fingers) => {
    const { onEnter, page } = setup()
    swipe(page, from, to, fingers)

    expect(onEnter).not.toHaveBeenCalled()
  })

  it('does nothing more while leaving', () => {
    const { onEnter } = setup(true)
    fireEvent.keyDown(window, { key: 'Enter' })
    act(() => vi.advanceTimersByTime(SHOW_MS))

    expect(onEnter).not.toHaveBeenCalled()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
