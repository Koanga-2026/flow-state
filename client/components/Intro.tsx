import useSessions from '../hooks/useSessions'
import { pluraliseDays } from '../lib/format'
import { currentStreak } from '../lib/insights'
import '../styles/insights.css'

// Pseudocode:
//   render the home screen heading and the short welcome text
//   -> above the heading: the current streak ("3 days in a row"), linking
//      down to the rhythm section
//   -> no streak yet (or still loading): the usual "Find your rhythm"
function Intro() {
  const { data } = useSessions()
  const streak = data ? currentStreak(data, new Date()) : 0

  return (
    <div className="intro">
      {streak > 0 ? (
        <a href="#rhythm" className="eyebrow streak-badge">
          <span />
          {pluraliseDays(streak)} in a row
        </a>
      ) : (
        <div className="eyebrow">
          <span />
          FIND YOUR RHYTHM
        </div>
      )}
      <h1>
        Less noise.
        <br />
        More <em>flow.</em>
      </h1>
      <p>
        Make room for one thing at a time.
        <br />
        Set your pace. Settle in. Begin.
      </p>
    </div>
  )
}

export default Intro
