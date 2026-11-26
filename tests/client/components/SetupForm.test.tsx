// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SetupForm from '../../../client/components/SetupForm'

function setup(overrides = {}) {
  const props = {
    theme: 'forest' as const,
    isDisabled: false,
    onThemeChange: vi.fn(),
    onStart: vi.fn(),
    ...overrides,
  }
  render(<SetupForm {...props} />)
  return { props, user: userEvent.setup() }
}

describe('SetupForm', () => {
  it('starts with a classic 25/5 session', () => {
    setup()

    expect(
      screen.getByText('25 min focus · 5 min break · Forest'),
    ).toBeVisible()
    expect(screen.getByLabelText(/Focus time/)).toBeVisible()
    expect(screen.getByLabelText(/Break time/)).toBeVisible()
    expect(screen.getByRole('button', { name: /Classic/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('starts the session with the chosen lengths as numbers', async () => {
    const { props, user } = setup()

    await user.click(screen.getByRole('button', { name: /Begin focus/ }))

    expect(props.onStart).toHaveBeenCalledWith(25, 5)
  })

  it('fills both lengths when a preset is picked', async () => {
    const { props, user } = setup()

    await user.click(screen.getByText('Customise session'))
    await user.click(screen.getByRole('button', { name: /Deep/ }))

    expect(screen.getByLabelText(/Focus time/)).toHaveValue(50)
    expect(screen.getByLabelText(/Break time/)).toHaveValue(10)
    expect(screen.getByRole('button', { name: /Deep/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: /Begin focus/ }))
    expect(props.onStart).toHaveBeenCalledWith(50, 10)
  })

  it('accepts typed lengths', async () => {
    const { props, user } = setup()

    await user.click(screen.getByText('Customise session'))
    await user.clear(screen.getByLabelText(/Focus time/))
    await user.type(screen.getByLabelText(/Focus time/), '40')
    await user.clear(screen.getByLabelText(/Break time/))
    await user.type(screen.getByLabelText(/Break time/), '8')
    await user.click(screen.getByRole('button', { name: /Begin focus/ }))

    expect(
      screen.getByText('40 min focus · 8 min break · Forest'),
    ).toBeVisible()
    expect(props.onStart).toHaveBeenCalledWith(40, 8)
    expect(screen.getByRole('button', { name: /Classic/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('does not start when a length is empty', async () => {
    const { props, user } = setup()

    await user.click(screen.getByText('Customise session'))
    await user.clear(screen.getByLabelText(/Focus time/))
    await user.click(screen.getByRole('button', { name: /Begin focus/ }))

    expect(props.onStart).not.toHaveBeenCalled()
  })

  it('reports a theme choice', async () => {
    const { props, user } = setup()

    await user.click(screen.getByText('Customise session'))
    await user.click(screen.getByRole('button', { name: 'Ocean' }))

    expect(props.onThemeChange).toHaveBeenCalledWith('ocean')
  })

  it('locks every control while disabled', () => {
    setup({ isDisabled: true })

    expect(screen.getByRole('button', { name: /Begin focus/ })).toBeDisabled()
    expect(screen.getByLabelText(/Focus time/)).toBeDisabled()
  })
})
