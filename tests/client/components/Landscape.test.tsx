// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Landscape from '../../../client/components/Landscape'

function hasVideo(container: HTMLElement): boolean {
  return container.querySelector('.study-background') !== null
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
})
