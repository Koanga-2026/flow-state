// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useToast from '../../../client/hooks/useToast'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useToast', () => {
  it('shows a message, then clears it after the delay', () => {
    const { result } = renderHook(() => useToast(1000))

    act(() => result.current.notify('Saved'))
    expect(result.current.toast).toBe('Saved')

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.toast).toBe('')
  })

  it('restarts the delay for a newer message', () => {
    const { result } = renderHook(() => useToast(1000))

    act(() => result.current.notify('First'))
    act(() => vi.advanceTimersByTime(800))
    act(() => result.current.notify('Second'))
    act(() => vi.advanceTimersByTime(800))

    expect(result.current.toast).toBe('Second')
  })
})
