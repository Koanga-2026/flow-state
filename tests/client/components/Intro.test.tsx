// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Intro from '../../../client/components/Intro'

describe('Intro', () => {
  it('shows the selected theme without a streak link', () => {
    const { rerender } = render(<Intro theme="forest" />)

    expect(
      screen.getByRole('heading', { name: 'Start a focus session: Forest' }),
    ).toHaveClass('sr-only')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()

    rerender(<Intro theme="ocean" />)
    expect(
      screen.getByRole('heading', { name: 'Start a focus session: Ocean' }),
    ).toHaveClass('sr-only')
  })
})
