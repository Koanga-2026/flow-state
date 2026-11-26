// Pseudocode:
//   render empty layered divs (glow, three mountains, mist)
//   -> the CSS draws and colours them from the current theme
//   -> hidden from screen readers because it is decoration only
//   when a session begins -> fade a quiet night sky over the home landscape
//   during a break -> crossfade into a calmer breathing background

import type { Phase } from '../../models/activeSession'
import StudyBackground from './StudyBackground'

// Decorative mountains behind every screen; colours come from the theme
function Landscape({
  isSessionActive,
  phase,
  paused = false,
}: {
  isSessionActive: boolean
  phase?: Phase
  paused?: boolean
}) {
  return (
    <div
      className="landscape"
      data-session-active={isSessionActive}
      data-phase={phase}
      aria-hidden="true"
    >
      <div className="glow" />
      <div className="mountain far" />
      <div className="mountain middle" />
      <div className="mountain near" />
      <div className="mist" />
      <div className="session-sky" />
      {isSessionActive && phase === 'focus' && (
        <StudyBackground paused={paused} />
      )}
      <div className="break-sky" />
    </div>
  )
}

export default Landscape
