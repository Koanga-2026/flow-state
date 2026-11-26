// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import FocusChart from '../../../client/components/FocusChart'

const days = [
  { date: new Date(2026, 10, 24), minutes: 0, isFuture: false },
  { date: new Date(2026, 10, 25), minutes: 30, isFuture: false },
  { date: new Date(2026, 10, 26), minutes: 52, isFuture: false },
]
const withFutureDay = [
  ...days,
  { date: new Date(2026, 10, 27), minutes: 0, isFuture: true },
]

// Same format the chart uses, so the test works in any locale
function formatDay(date: Date) {
  return date.toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

// jsdom has no PointerEvent, so build one with pointerType set by hand
function touchPointer(type: string, relatedTarget: Element | null = null) {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget })
  Object.defineProperty(event, 'pointerType', { value: 'touch' })
  return event
}

describe('FocusChart', () => {
  it('draws one column per day, with a thin stub for empty days', () => {
    const { container } = render(
      <FocusChart days={days} description="so far" />,
    )

    expect(container.querySelectorAll('.focus-column')).toHaveLength(3)
    expect(container.querySelectorAll('.focus-bar.is-empty')).toHaveLength(1)
    expect(
      screen.getByRole('img', {
        name: 'Focus minutes so far, 82 minutes in total',
      }),
    ).toBeInTheDocument()
  })

  it('shows the day and its minutes while a day is hovered', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <FocusChart days={days} description="so far" />,
    )
    const label = `${formatDay(days[2].date)} · 52 min`

    await user.hover(container.querySelectorAll('.focus-column')[2])
    expect(screen.getByText(label)).toBeInTheDocument()

    await user.unhover(screen.getByRole('img'))
    expect(screen.queryByText(label)).not.toBeInTheDocument()
  })

  it('keeps a tapped day showing after the finger lifts', () => {
    const { container } = render(
      <FocusChart days={days} description="so far" />,
    )
    const column = container.querySelectorAll('.focus-column')[1]
    const label = `${formatDay(days[1].date)} · 30 min`

    // A tap: the pointer arrives, then phones report it leaving at once
    fireEvent(column, touchPointer('pointerover'))
    fireEvent(column, touchPointer('pointerout', document.body))
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('lists every day in the table view, and switches back', async () => {
    const user = userEvent.setup()
    render(<FocusChart days={days} description="so far" />)

    await user.click(screen.getByRole('button', { name: 'View as table' }))
    expect(screen.getAllByRole('row')).toHaveLength(4) // header + 3 days
    expect(screen.getByText(formatDay(days[1].date))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View as chart' }))
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('leaves days still to come blank, with no tooltip or table row', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <FocusChart days={withFutureDay} description="this week" />,
    )
    const columns = container.querySelectorAll('.focus-column')

    expect(columns).toHaveLength(4)
    expect(columns[3]).toBeEmptyDOMElement()
    await user.hover(columns[3])
    expect(screen.queryByText(/· 0 min/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'View as table' }))
    expect(screen.getAllByRole('row')).toHaveLength(4) // header + 3 past days
  })
})
