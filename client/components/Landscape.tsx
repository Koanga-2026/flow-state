// Pseudocode:
//   render empty layered divs (glow, three mountains, mist)
//   -> the CSS draws and colours them from the current theme
//   -> hidden from screen readers because it is decoration only
//   when a session begins -> fade a quiet night sky over the home landscape
//   focus in the lofi atmosphere -> show the studying video over the sky
//   focus in a nature atmosphere -> show its animated scene over the sky
//   during a break -> crossfade into a calmer breathing background

import type { Phase } from '../../models/activeSession'
import { isNatureTheme } from '../../models/session'
import type { Theme } from '../../models/session'
import AtmosphereScene from './AtmosphereScene'
import StudyBackground from './StudyBackground'

// Decorative mountains behind every screen; colours come from the theme
function Landscape({
  theme,
  isSessionActive,
  phase,
  paused = false,
}: {
  theme: Theme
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
      {isSessionActive && phase === 'focus' && theme === 'lofi' && (
        <StudyBackground paused={paused} />
      )}
      {isSessionActive && phase === 'focus' && isNatureTheme(theme) && (
        <AtmosphereScene theme={theme} isPaused={paused} />
      )}
      <div className="break-sky" />
    </div>
  )
}

export default Landscape
