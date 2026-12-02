// @vitest-environment jsdom
// Pseudocode:
//   Space and M call their handlers while enabled, even on a focused button
//   nothing happens while disabled, in a text box, or with a modifier or
//   held key

import { fireEvent, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useSessionShortcuts from '../../../client/hooks/useSessionShortcuts'

function setup(isEnabled = true) {
  const onPause = vi.fn()
  const onToggleSound = vi.fn()
  const hook = renderHook(
    (enabled: boolean) =>
      useSessionShortcuts({ isEnabled: enabled, onPause, onToggleSound }),
    { initialProps: isEnabled },
  )
  return { onPause, onToggleSound, ...hook }
}

describe('useSessionShortcuts', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('pauses with Space and mutes with M', () => {
    const { onPause, onToggleSound } = setup()
    fireEvent.keyDown(document.body, { key: ' ' })
    fireEvent.keyDown(document.body, { key: 'm' })
    fireEvent.keyDown(document.body, { key: 'M' })

    expect(onPause).toHaveBeenCalledTimes(1)
    expect(onToggleSound).toHaveBeenCalledTimes(2)
  })

  it('does nothing while disabled', () => {
    const { onPause, onToggleSound, rerender } = setup(false)
    fireEvent.keyDown(document.body, { key: ' ' })
    expect(onPause).not.toHaveBeenCalled()

    rerender(true)
    rerender(false)
    fireEvent.keyDown(document.body, { key: 'm' })
    expect(onToggleSound).not.toHaveBeenCalled()
  })

  it('pauses with Space on a focused button, without pressing it', () => {
    const { onPause } = setup()
    const button = document.createElement('button')
    document.body.append(button)
    fireEvent.keyDown(button, { key: ' ' })

    expect(onPause).toHaveBeenCalledTimes(1)
    // false means the browser's own press on key-up was cancelled
    expect(fireEvent.keyUp(button, { key: ' ' })).toBe(false)
  })

  it('leaves text boxes, held keys and modifier keys alone', () => {
    const { onPause, onToggleSound } = setup()
    const input = document.createElement('input')
    document.body.append(input)
    fireEvent.keyDown(input, { key: ' ' })
    fireEvent.keyDown(input, { key: 'm' })
    fireEvent.keyDown(document.body, { key: 'm', ctrlKey: true })
    fireEvent.keyDown(document.body, { key: ' ', repeat: true })

    expect(onPause).not.toHaveBeenCalled()
    expect(onToggleSound).not.toHaveBeenCalled()
  })
})
