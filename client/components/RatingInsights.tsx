// Pseudocode:
//   no ratings yet -> say how to start
//   otherwise -> the average of every rating, in the word you would choose
//                for it, then as a number
//             -> the five best rated flows (or themes, for sessions without
//                one), each with its average and number of ratings

import type { Session } from '../../models/session'
import { MAX_RATING } from '../../models/session'
import { pluraliseRatings } from '../lib/format'
import { averageRating, rankRatings } from '../lib/insights'
import { ratingWord } from '../lib/ratings'
import { thumbnailImage } from '../lib/sceneImage'
import '../styles/ratings.css'

interface Props {
  sessions: Session[]
}

const MOST_SHOWN = 5

function RatingInsights({ sessions }: Props) {
  const average = averageRating(sessions)
  const ranking = rankRatings(sessions)
  const total = ranking.reduce((sum, { count }) => sum + count, 0)

  return (
    <section className="insights-ratings" aria-labelledby="ratings-heading">
      <h2 id="ratings-heading">How your sessions felt</h2>
      {average === null ? (
        <p className="insights-empty">
          Rate a session when you finish, and it will show up here.
        </p>
      ) : (
        <>
          <p className="insights-ratings-average">
            <span className="stat-value">{ratingWord(average)}</span>{' '}
            {average.toFixed(1)} out of {MAX_RATING} from{' '}
            {pluraliseRatings(total)}
          </p>
          <ul className="theme-ranking" role="list">
            {ranking.slice(0, MOST_SHOWN).map((flow) => (
              <li key={flow.key}>
                <span className="theme-rank">{ratingWord(flow.average)}</span>
                <span className="theme-ranking-name">
                  <span
                    className="theme-thumbnail"
                    data-scene={flow.theme}
                    style={thumbnailImage(flow.imageUrl)}
                    aria-hidden="true"
                  />
                  <span className="rating-name">{flow.name}</span>
                </span>
                <span className="theme-uses">
                  {flow.average.toFixed(1)}
                  <span className="sr-only"> out of {MAX_RATING}</span> ·{' '}
                  {pluraliseRatings(flow.count)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export default RatingInsights
