// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { THEMES } from '../../../models/session'
import Landscape from '../../../client/components/Landscape'

describe('Landscape', () => {
  it.each(THEMES)('uses a still background for %s', (theme) => {
    const { container } = render(<Landscape theme={theme} phase="focus" />)
    const backdrop = container.querySelector('.session-art')
    expect(backdrop).toHaveAttribute('data-scene', theme)
    expect(backdrop).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('video, canvas')).not.toBeInTheDocument()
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
})
