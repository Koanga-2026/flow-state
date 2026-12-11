// Turn the session log into overview metrics and a daily focus dashboard.
import { useState } from 'react'
import useAccessToken from '../hooks/useAccessToken'
import useInView from '../hooks/useInView'
import useSessions from '../hooks/useSessions'
import { capitalise, formatDuration } from '../lib/format'
import {
  averageSessionMinutes,
  currentStreak,
  dailyFocusMinutes,
  rankThemes,
  weekFocusMinutes,
  weeklyFocus,
} from '../lib/insights'
import FocusChart from './FocusChart'
import LoadError from './LoadError'
import LockedPanel from './LockedPanel'
import RatingInsights from './RatingInsights'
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

function streakLabel(streak: number): string {
  if (streak === 0) return 'Start a streak today'
  return streak === 1 ? 'day in a row' : 'days in a row'
}

const PERCENT_CHANGE = new Intl.NumberFormat(undefined, {
  style: 'percent',
  signDisplay: 'exceptZero',
})

// '+25%', '-8%', or 'Level' when it rounds to no change, since '0%' in a
// full ring reads as no focus at all
function weeklyChangeLabel(change: number | null): string {
  if (change === null) return '—'
  if (Math.round(change * 100) === 0) return 'Level'
  return PERCENT_CHANGE.format(change)
}

function Insights({ now = new Date() }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data, isError, refetch } = useSessions()
  const [range, setRange] = useState<Range>('week')
  const [ref, isInView] = useInView<HTMLElement>()
  const streak = data ? currentStreak(data, now) : 0
  const { thisWeek, change: weeklyChange } = weeklyFocus(data ?? [], now)
  // The ring fills as this week catches up with last week's pace: full when
  // level or ahead, partly filled after a drop
  const ringFill = Math.max(0, Math.min(1, 1 + (weeklyChange ?? 0))) * 100

  const days =
    range === 'week'
      ? weekFocusMinutes(data ?? [], now)
      : dailyFocusMinutes(data ?? [], 30, now)

  return (
    <section
      id="rhythm"
      ref={ref}
      className={isInView ? 'insights is-visible' : 'insights'}
      aria-labelledby="insights-heading"
    >
      <h1 id="insights-heading">Insights</h1>
      {isReady && !isSignedIn ? (
        <LockedPanel
          title="Sign in to see your rhythm"
          description="Streaks, weekly focus hours and your average session, built from your sessions."
        />
      ) : !data && isError ? (
        <LoadError
          message="We couldn’t load your insights just now."
          onRetry={() => void refetch()}
        />
      ) : !data ? (
        <p className="insights-empty" role="status">
          Loading focus insights…
        </p>
      ) : !data.some((session) => session.total_focus_seconds > 0) ? (
        <p className="insights-empty">
          Your rhythm will take shape after your first session.{' '}
          <a href="#home">Start a session</a>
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
              value={formatDuration(thisWeek)}
              label="Focus this week"
            />
            <StatTile
              value={`${averageSessionMinutes(data)} min`}
              label="Average focus per session"
            />
          </div>
          <section className="insights-daily" aria-labelledby="focus-per-day">
            <div className="insights-chart-heading">
              <h2 id="focus-per-day">Focus by day</h2>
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
              days={days}
              description={
                RANGES.find((option) => option.value === range)!.description
              }
            />
          </section>
          <div className="insights-breakdown">
            <section
              className="insights-themes"
              aria-labelledby="favourite-themes"
            >
              <h2 id="favourite-themes">Your favourite themes</h2>
              <ul className="theme-ranking" role="list">
                {rankThemes(data).map(({ theme, count, rank }) => (
                  <li key={theme}>
                    <span className="theme-rank">#{rank}</span>
                    <span className="theme-ranking-name">
                      <span
                        className="theme-thumbnail"
                        data-scene={theme}
                        aria-hidden="true"
                      />
                      {capitalise(theme)}
                    </span>
                    <span className="theme-uses">
                      {count} {count === 1 ? 'session' : 'sessions'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="insights-weekly" aria-labelledby="weekly-focus">
              <h2 id="weekly-focus">Weekly focus</h2>
              <div className="insights-weekly-ring">
                <span
                  className="insights-ring-track"
                  aria-hidden="true"
                  style={{
                    backgroundImage: `conic-gradient(var(--accent) ${ringFill}%, #ffffff1f 0)`,
                  }}
                />
                <span>{weeklyChangeLabel(weeklyChange)}</span>
              </div>
              <p className="insights-weekly-caption">
                {weeklyChange === null
                  ? 'Nothing to compare with last week yet'
                  : 'Compared with this time last week'}
              </p>
            </section>
          </div>
          <RatingInsights sessions={data} />
        </>
      )}
    </section>
  )
}

export default Insights
