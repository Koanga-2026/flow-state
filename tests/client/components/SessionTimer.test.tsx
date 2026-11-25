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
    expect(screen.getByText('FOCUS / INTERVAL 01')).toBeInTheDocument()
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

    expect(screen.getByText('Breathe in')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent('05:00')
  })

  it('offers next focus or finish when the break is over', async () => {
    const ready = { ...running, phase: 'ready' as const, paused: true }
    const { props, user } = setup(ready)

    expect(
      screen.getByRole('button', { name: 'Start next focus' }),
    ).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Start next focus' }))
    await user.click(screen.getByRole('button', { name: 'Finish for now' }))
    expect(props.onContinue).toHaveBeenCalled()
    expect(props.onFinish).toHaveBeenCalled()
  })

  it('finishes from the running screen', async () => {
    const { props, user } = setup(running)

    await user.click(screen.getByRole('button', { name: 'Finish session' }))

    expect(props.onFinish).toHaveBeenCalled()
  })
})
