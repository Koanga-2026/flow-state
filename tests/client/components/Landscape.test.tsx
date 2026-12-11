// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEMES } from '../../../models/session'
import Landscape from '../../../client/components/Landscape'

describe('Landscape', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it.each(THEMES)('uses the theme artwork for %s', (theme) => {
    const { container } = render(<Landscape theme={theme} phase="focus" />)
    const backdrop = container.querySelector('.session-art')
    expect(backdrop).toHaveAttribute('data-scene', theme)
    expect(backdrop).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('video')).not.toBeInTheDocument()
  })

  it('adds rain and steam only to the built-in Lofi artwork', () => {
    const { container, rerender } = render(
      <Landscape theme="lofi" phase="focus" />,
    )
    expect(container.querySelector('.lofi-rain span')).toBeInTheDocument()
    expect(container.querySelector('.lofi-steam')).toBeInTheDocument()

    rerender(
      <Landscape
        theme="lofi"
        phase="focus"
        imageUrl="https://example.com/scene.jpg"
      />,
    )
    expect(container.querySelector('.lofi-motion')).not.toBeInTheDocument()

    rerender(<Landscape theme="ocean" phase="focus" />)
    expect(container.querySelector('.lofi-motion')).not.toBeInTheDocument()
  })

  it('keeps the selected artwork through breaks and the ready phase', () => {
    const { container, rerender } = render(
      <Landscape theme="ocean" phase="break" />,
    )
    const backdrop = container.querySelector('.session-art')
    expect(backdrop).toHaveAttribute('data-phase', 'break')
    rerender(<Landscape theme="ocean" phase="ready" />)
    expect(backdrop).toHaveAttribute('data-phase', 'ready')
    expect(backdrop).toHaveAttribute('data-scene', 'ocean')
  })

  it.each(['forest', 'ocean', 'dusk'] as const)(
    'plays the built-in %s video when motion is allowed',
    (theme) => {
      const play = vi
        .spyOn(HTMLMediaElement.prototype, 'play')
        .mockResolvedValue()
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
      const { container, rerender } = render(
        <Landscape theme={theme} phase="focus" />,
      )
      const video = container.querySelector('video')
      expect(video).toHaveAttribute('src', `/images/flowstate-${theme}.mp4`)
      expect(video?.muted).toBe(true)
      expect(video?.loop).toBe(true)
      expect(play).toHaveBeenCalledOnce()

      rerender(
        <Landscape
          theme={theme}
          phase="focus"
          imageUrl="https://example.com/forest.jpg"
        />,
      )
      expect(container.querySelector('video')).not.toBeInTheDocument()
    },
  )

  it('keeps the Forest backdrop still when reduced motion is requested', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const { container } = render(<Landscape theme="forest" phase="focus" />)
    expect(container.querySelector('[data-scene="forest"]')).toBeInTheDocument()
    expect(container.querySelector('video')).not.toBeInTheDocument()
  })
})
