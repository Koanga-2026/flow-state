// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ActiveSession } from '../../../models/activeSession'
import { startSession } from '../../../client/lib/timer'
import SessionTimer from '../../../client/components/SessionTimer'

const running = startSession(1, 25, 5, 0)

function setup(session: ActiveSession, now = 0) {
  const props = {
    session,
    now,
    isBusy: false,
    onPause: vi.fn(),
    onContinue: vi.fn(),
    onFinish: vi.fn(),
  }
  render(<SessionTimer {...props} />)
  return { props, user: userEvent.setup() }
}

describe('SessionTimer', () => {
  it('shows the countdown and focus words while running', () => {
    setup(running, 60_000)

    expect(screen.getByRole('timer')).toHaveTextContent('24:00')
    expect(screen.getByText('TIME TO FOCUS')).toBeInTheDocument()
    expect(screen.getByText('Interval 01')).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Interval time remaining' }),
    ).toHaveAttribute('aria-valuenow', '96')
  })

  it('puts keyboard focus on Pause and calls onPause', async () => {
    const { props, user } = setup(running)

    expect(screen.getByRole('button', { name: 'Pause session' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Pause session' }))
    expect(props.onPause).toHaveBeenCalled()
  })

  it('offers Resume while paused', () => {
    setup({ ...running, paused: true, remaining: 600 })

    expect(screen.getByRole('button', { name: 'Resume session' })).toBeVisible()
    expect(screen.getByRole('timer')).toHaveTextContent('10:00')
  })

  it('guides breathing during a break', () => {
    setup({ ...running, phase: 'break', deadline: 300_000 }, 0)

    const cue = screen.getByText('Breathe in')
    const timer = screen.getByRole('timer')
    expect(timer).toHaveTextContent('05:00')
    expect(cue.closest('.stage-clock')).toContainElement(timer)
  })

  it('explains the breathing once, without announcing every step', () => {
    setup({ ...running, phase: 'break', deadline: 300_000 }, 0)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Break started. Breathe in for 4 seconds, hold for 4, breathe out for 4, hold for 4, and repeat.',
    )
    expect(screen.getByText('Breathe in')).not.toHaveAttribute('role')
  })

  it('follows elapsed break time through the four breathing steps', () => {
    const props = {
      session: { ...running, phase: 'break' as const, deadline: 300_000 },
      now: 2000,
      isBusy: false,
      onPause: vi.fn(),
      onContinue: vi.fn(),
      onFinish: vi.fn(),
    }
    const { container, rerender } = render(<SessionTimer {...props} />)
    const fill = container.querySelector('.breathing-fill')
    expect(fill).toHaveStyle({ transform: 'scale(0.6)' })
    rerender(<SessionTimer {...props} now={3000} />)
    expect(fill).toHaveStyle({ transform: 'scale(0.875)' })
    rerender(<SessionTimer {...props} now={4000} />)
    expect(screen.getByText('Hold')).toBeVisible()
    expect(fill).toHaveStyle({ transform: 'scale(1)' })
    rerender(<SessionTimer {...props} now={8000} />)
    expect(screen.getByText('Breathe out')).toBeVisible()
    expect(fill).toHaveStyle({ transform: 'scale(1)' })
    rerender(<SessionTimer {...props} now={10000} />)
    expect(fill).toHaveStyle({ transform: 'scale(0.6)' })
    rerender(<SessionTimer {...props} now={12000} />)
    expect(screen.getByText('Hold')).toBeVisible()
    expect(fill).toHaveStyle({ transform: 'scale(0.2)' })
    rerender(<SessionTimer {...props} now={16000} />)
    expect(screen.getByText('Breathe in')).toBeVisible()
    rerender(<SessionTimer {...props} now={18000} />)
    expect(fill).toHaveStyle({ transform: 'scale(0.6)' })
  })

  it.each([
    [1, true],
    [2, false],
  ])(
    'after interval %i, spells out the breathing pattern: %s',
    (intervals, isShown) => {
      setup({ ...running, phase: 'break', intervals, deadline: 300_000 }, 0)
      const hint = screen.queryByText(
        'In for 4, hold for 4, out for 4, hold for 4.',
      )
      expect(hint !== null).toBe(isShown)
    },
  )

  it('counts the seconds of each breath, for when the circle is hidden', () => {
    const props = {
      session: { ...running, phase: 'break' as const, deadline: 300_000 },
      now: 0,
      isBusy: false,
      onPause: vi.fn(),
      onContinue: vi.fn(),
      onFinish: vi.fn(),
    }
    const { container, rerender } = render(<SessionTimer {...props} />)
    const breath = () => container.querySelector('#breath')
    expect(breath()).toHaveTextContent('Breathe in · 1')
    rerender(<SessionTimer {...props} now={3500} />)
    expect(breath()).toHaveTextContent('Breathe in · 4')
    rerender(<SessionTimer {...props} now={5000} />)
    expect(breath()).toHaveTextContent('Hold · 2')
  })

  it('replaces breathing with the final countdown', () => {
    setup({ ...running, phase: 'break', deadline: 300_000 }, 290_000)
    expect(screen.getByRole('timer')).toHaveTextContent('00:10')
    expect(screen.queryByText('Almost ready')).not.toBeInTheDocument()
    expect(screen.queryByText('Breathe in')).not.toBeInTheDocument()
  })

  it('freezes the breathing guide when paused', () => {
    setup({ ...running, phase: 'break', paused: true, remaining: 292 }, 100_000)
    expect(screen.getByText('Breathing paused')).toBeVisible()
    expect(screen.getByRole('timer')).toHaveTextContent('04:52')
  })

  it('offers next focus or finish when the break is over', async () => {
    const ready = {
      ...running,
      phase: 'ready' as const,
      paused: true,
      intervals: 1,
    }
    const { props, user } = setup(ready)
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Start interval 2' }),
    ).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Start interval 2' }))
    await user.click(screen.getByRole('button', { name: 'Finish session' }))
    expect(props.onContinue).toHaveBeenCalled()
    expect(props.onFinish).toHaveBeenCalled()
  })

  it('finishes from the running screen', async () => {
    const { props, user } = setup(running)

    await user.click(screen.getByRole('button', { name: 'Finish session' }))

    expect(props.onFinish).toHaveBeenCalled()
  })
})
