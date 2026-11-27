// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Landscape from '../../../client/components/Landscape'
import { stubCanvas } from '../../helpers/fakeCanvas'

beforeEach(() => {
  stubCanvas()
})

afterEach(() => {
  vi.restoreAllMocks()
})

function hasVideo(container: HTMLElement): boolean {
  return container.querySelector('.study-background') !== null
}

function hasScene(container: HTMLElement): boolean {
  return container.querySelector('.atmosphere-scene') !== null
}

describe('Landscape', () => {
  it('shows the studying video during focus in the lofi atmosphere', () => {
    const { container } = render(
      <Landscape theme="lofi" isSessionActive phase="focus" />,
    )
    expect(hasVideo(container)).toBe(true)
  })

  it('leaves the video out of the other atmospheres', () => {
    for (const theme of ['forest', 'ocean', 'dusk'] as const) {
      const { container, unmount } = render(
        <Landscape theme={theme} isSessionActive phase="focus" />,
      )
      expect(hasVideo(container)).toBe(false)
      unmount()
    }
  })

  it('hides the video during breaks and before a session starts', () => {
    const onBreak = render(
      <Landscape theme="lofi" isSessionActive phase="break" />,
    )
    expect(hasVideo(onBreak.container)).toBe(false)
    const atHome = render(<Landscape theme="lofi" isSessionActive={false} />)
    expect(hasVideo(atHome.container)).toBe(false)
  })

  it('shows the animated scene during focus in the nature atmospheres', () => {
    for (const theme of ['forest', 'ocean', 'dusk'] as const) {
      const { container, unmount } = render(
        <Landscape theme={theme} isSessionActive phase="focus" />,
      )
      expect(hasScene(container)).toBe(true)
      unmount()
    }
  })

  it('leaves the scene out of lofi, breaks and the home screen', () => {
    const lofi = render(
      <Landscape theme="lofi" isSessionActive phase="focus" />,
    )
    expect(hasScene(lofi.container)).toBe(false)
    const onBreak = render(
      <Landscape theme="forest" isSessionActive phase="break" />,
    )
    expect(hasScene(onBreak.container)).toBe(false)
    const atHome = render(<Landscape theme="forest" isSessionActive={false} />)
    expect(hasScene(atHome.container)).toBe(false)
  })
})
