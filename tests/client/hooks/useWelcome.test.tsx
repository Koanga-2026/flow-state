// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useWelcome, { LEAVE_MS } from '../../../client/hooks/useWelcome'
import { WELCOME_STORAGE_KEY } from '../../../client/lib/welcomeStorage'

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers()
})

afterEach(() => vi.useRealTimers())

describe('useWelcome', () => {
  it('shows until you enter, then zooms away', () => {
    const { result } = renderHook(() => useWelcome())
    expect(result.current.welcome).toBe('showing')

    act(() => result.current.enter())
    expect(result.current.welcome).toBe('leaving')

    act(() => vi.advanceTimersByTime(LEAVE_MS))
    expect(result.current.welcome).toBe('done')
  })

  it('only shows once in a visit, even after a refresh', () => {
    const first = renderHook(() => useWelcome())
    act(() => first.result.current.enter())
    first.unmount()

    expect(renderHook(() => useWelcome()).result.current.welcome).toBe('done')
  })

  it('shows again on the next visit', () => {
    const first = renderHook(() => useWelcome())
    act(() => first.result.current.enter())
    first.unmount()
    // What the browser does when the tab is closed
    sessionStorage.clear()

    expect(renderHook(() => useWelcome()).result.current.welcome).toBe(
      'showing',
    )
  })

  it('shows again if you left without entering', () => {
    renderHook(() => useWelcome()).unmount()

    expect(sessionStorage.getItem(WELCOME_STORAGE_KEY)).toBeNull()
    expect(renderHook(() => useWelcome()).result.current.welcome).toBe(
      'showing',
    )
  })

  it('leaves straight away with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { result } = renderHook(() => useWelcome())
    act(() => result.current.enter())

    expect(result.current.welcome).toBe('done')
  })

  it('still lets you in when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useWelcome())
    expect(result.current.welcome).toBe('showing')

    act(() => result.current.enter())
    expect(result.current.welcome).toBe('leaving')
  })
})
