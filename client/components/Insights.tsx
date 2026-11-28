import { useState } from 'react'
import useAccessToken from '../hooks/useAccessToken'
import useInView from '../hooks/useInView'
import useSessions from '../hooks/useSessions'
import { formatDuration } from '../lib/format'
import {
  averageSessionMinutes,
  bestTimeOfDay,
  currentStreak,
  dailyFocusMinutes,
  focusSecondsSince,
  startOfWeek,
  weekFocusMinutes,
  type TimeOfDay,
} from '../lib/insights'
import FocusChart from './FocusChart'
import LockedPanel from './LockedPanel'
import StatTile from './StatTile'
import '../styles/insights.css'

interface Props {
  now?: Date
}

type Range = 'week' | 'month'

const RANGES: { value: Range; label: string; description: string }[] = [
  { value: 'week', label: 'This week', description: 'this week' },
  { value: 'month', label: '30 days', description: 'the last 30 days' },
]

const BEST_TIME_COPY: Record<TimeOfDay, string> = {
  morning: 'in the mornings',
  afternoon: 'in the afternoons',
  evening: 'in the evenings',
  night: 'late at night',
}

function streakLabel(streak: number): string {
  if (streak === 0) return 'Start a streak today'
  return streak === 1 ? 'day in a row' : 'days in a row'
}

// Pseudocode:
//   guest -> show the heading with the section locked under it
//   signed in ->
//   load the session log (shared with the log above, so no extra request)
//   -> nothing until it loads (the log shows loading and errors)
//   -> no focus time yet: a gentle message
//   -> otherwise: the streak (featured), this week's total, average session, the daily
//      chart (this week Monday to Sunday, or the last 30 days), and the
//      best time of day
//   the bars grow in the first time the section scrolls into view
function Insights({ now = new Date() }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data } = useSessions()
  const [range, setRange] = useState<Range>('week')
  const [ref, isInView] = useInView<HTMLElement>()

  if (isReady && !isSignedIn) {
    return (
      <section id="rhythm" className="insights is-visible">
        <div className="eyebrow">YOUR RHYTHM</div>
        <h2>How your focus is flowing.</h2>
        <LockedPanel
          title="Sign in to see your rhythm"
          description="Streaks, weekly focus hours and your best time of day, built from your sessions."
        />
      </section>
    )
  }

  if (!data) return null

  const hasFocus = data.some((session) => session.total_focus_seconds > 0)
  const streak = currentStreak(data, now)
  const best = bestTimeOfDay(data)

  return (
    <section
      id="rhythm"
      ref={ref}
      className={isInView ? 'insights is-visible' : 'insights'}
    >
      <div className="eyebrow">YOUR RHYTHM</div>
      <h2>How your focus is flowing.</h2>
      {!hasFocus ? (
        <p className="insights-empty">
          Your rhythm will take shape after your first session.
        </p>
      ) : (
        <>
          <div className="insights-stats">
            <StatTile
              value={String(streak)}
              label={streakLabel(streak)}
              isFeatured
            />
            <StatTile
              value={formatDuration(focusSecondsSince(data, startOfWeek(now)))}
              label="this week"
            />
            <StatTile
              value={`${averageSessionMinutes(data)} min`}
              label="per session"
            />
          </div>
          <div className="insights-chart-heading">
            <h3>Focus minutes</h3>
            <div
              className="insights-range"
              role="group"
              aria-label="Chart range"
            >
              {RANGES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={range === option.value}
                  onClick={() => setRange(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <FocusChart
            days={
              range === 'week'
                ? weekFocusMinutes(data, now)
                : dailyFocusMinutes(data, 30, now)
            }
            description={
              RANGES.find((option) => option.value === range)!.description
            }
          />
          {best && (
            <p className="insights-note">
              You settle in best {BEST_TIME_COPY[best]}.
            </p>
          )}
        </>
      )}
    </section>
  )
}

export default Insights
