import { useState } from 'react'
import type { DayFocus } from '../lib/insights'

interface Props {
  days: DayFocus[]
  description: string // e.g. 'this week', for screen readers
}

// Pseudocode:
//   one column per day, with a bar as tall as that day's focus minutes
//   -> hovering or tapping a column shows the day and its minutes
//      (a tap keeps it showing until another day is tapped)
//   -> days still to come this week are left blank
//   -> labels under every day (7 days) or once a week (30 days)
//   -> "View as table" swaps the bars for a plain table of each day so far

// The tallest bar fills 80% of the chart, leaving room for the tooltip
const TALLEST_BAR = 80

// 'Thu, 26 Nov' in the viewer's locale
function formatDay(date: Date): string {
  return date.toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function axisLabel(date: Date, isShortRange: boolean): string {
  return isShortRange
    ? date.toLocaleDateString([], { weekday: 'short' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

// Keep the tooltip inside the chart near either edge
function tooltipSide(position: number): string {
  if (position < 0.15) return ' is-start'
  if (position > 0.85) return ' is-end'
  return ''
}

function FocusChart({ days, description }: Props) {
  const [activeDate, setActiveDate] = useState<number | null>(null)
  const [isTable, setIsTable] = useState(false)

  const isShortRange = days.length <= 7
  const pastDays = days.filter((day) => !day.isFuture)
  const most = Math.max(1, ...pastDays.map((day) => day.minutes))
  const total = pastDays.reduce((sum, day) => sum + day.minutes, 0)
  const activeIndex = days.findIndex(
    (day) => !day.isFuture && day.date.getTime() === activeDate,
  )
  const active = days[activeIndex]
  const position = (activeIndex + 0.5) / days.length

  // Weekly labels count back from today, so today is always labelled
  const showLabel = (index: number) =>
    isShortRange || (days.length - 1 - index) % 7 === 0

  return (
    <figure className="focus-chart">
      {isTable ? (
        <table className="focus-table">
          <caption>Focus minutes per day</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Minutes</th>
            </tr>
          </thead>
          <tbody>
            {pastDays.map((day) => (
              <tr key={day.date.toISOString()}>
                <td>{formatDay(day.date)}</td>
                <td>{day.minutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <div
            className="focus-bars"
            role="img"
            aria-label={`Focus minutes ${description}, ${total} minutes in total`}
            onPointerLeave={(event) => {
              // Phones fire this straight after a tap, which would hide the
              // tooltip at once, so a tapped day stays until the next tap
              if (event.pointerType !== 'touch') setActiveDate(null)
            }}
          >
            {days.map((day, index) => (
              <div
                key={day.date.toISOString()}
                className={
                  index === activeIndex
                    ? 'focus-column is-active'
                    : 'focus-column'
                }
                onPointerEnter={() =>
                  setActiveDate(day.isFuture ? null : day.date.getTime())
                }
              >
                {day.isFuture ? null : day.minutes > 0 ? (
                  <div
                    className="focus-bar"
                    style={{ height: `${(day.minutes / most) * TALLEST_BAR}%` }}
                  />
                ) : (
                  <div className="focus-bar is-empty" />
                )}
              </div>
            ))}
            {active && (
              <div
                className={`focus-tooltip${tooltipSide(position)}`}
                style={{ left: `${position * 100}%` }}
              >
                {`${formatDay(active.date)} · ${active.minutes} min`}
              </div>
            )}
          </div>
          <div className="focus-axis" aria-hidden="true">
            {days.map((day, index) => (
              <span key={day.date.toISOString()}>
                {showLabel(index) ? axisLabel(day.date, isShortRange) : ''}
              </span>
            ))}
          </div>
        </>
      )}
      <button
        type="button"
        className="focus-table-toggle"
        onClick={() => setIsTable(!isTable)}
      >
        {isTable ? 'View as chart' : 'View as table'}
      </button>
    </figure>
  )
}

export default FocusChart
