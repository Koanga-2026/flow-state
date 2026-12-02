// Pseudocode:
//   display the flow's own picture, or the selected theme's still image behind the page
//   darken someone's own picture more, so the timer stays readable on it
//   blur and dim the image while setting up a session
//   use a softer contrast treatment during breaks
//   animate the window and coffee in the built-in Lofi scene
//   play the built-in footage for Forest, Ocean, and Dusk

import type { Phase } from '../../models/activeSession'
import type { Theme } from '../../models/session'
import { sceneImage } from '../lib/sceneImage'
import SceneVideo from './SceneVideo'
import '../styles/lofi-scene.css'

// Trace wet streaks from pane to frame on a 750 × 500 copy of the artwork.
const RAIN_TRACKS = [
  { x: 390, start: 13, end: 98 },
  { x: 406, start: 9, end: 96 },
  { x: 425, start: 41, end: 95 },
  { x: 449, start: 22, end: 93 },
  { x: 472, start: 112, end: 260 },
  { x: 491, start: 16, end: 88 },
  { x: 507, start: 104, end: 261 },
  { x: 515, start: 128, end: 261 },
  { x: 529, start: 15, end: 86 },
  { x: 382, start: 117, end: 257 },
  { x: 404, start: 133, end: 258 },
  { x: 433, start: 109, end: 258 },
  { x: 455, start: 138, end: 259 },
  { x: 552, start: 15, end: 85 },
  { x: 558, start: 104, end: 263 },
  { x: 579, start: 28, end: 82 },
  { x: 592, start: 12, end: 81 },
  { x: 612, start: 98, end: 266 },
  { x: 628, start: 9, end: 78 },
  { x: 646, start: 22, end: 77 },
  { x: 656, start: 110, end: 268 },
  { x: 667, start: 8, end: 76 },
  { x: 681, start: 18, end: 75 },
  { x: 697, start: 7, end: 74 },
  { x: 567, start: 113, end: 264 },
  { x: 582, start: 121, end: 265 },
  { x: 600, start: 100, end: 265 },
  { x: 626, start: 124, end: 267 },
  { x: 643, start: 97, end: 267 },
  { x: 677, start: 107, end: 269 },
  { x: 690, start: 91, end: 254 },
  { x: 700, start: 102, end: 247 },
  { x: 737, start: 5, end: 71 },
  { x: 745, start: 88, end: 218 },
]

interface Props {
  theme: Theme
  phase?: Phase
  imageUrl?: string | null
}

function Landscape({ theme, phase, imageUrl }: Props) {
  return (
    <div
      className="session-art"
      data-scene={theme}
      data-phase={phase}
      data-own-image={imageUrl ? true : undefined}
      style={sceneImage(imageUrl)}
      aria-hidden="true"
    >
      {theme === 'lofi' && !imageUrl && (
        <div className="lofi-motion">
          <div className="lofi-rain">
            {RAIN_TRACKS.map(({ x, start, end }, index) => (
              <span
                key={x}
                style={{
                  left: `${(x / 750) * 100}%`,
                  top: `${(start / 500) * 100}%`,
                  height: `${((end - start) / 500) * 100}%`,
                  animationDelay: `${-((index * 1.7) % 5)}s`,
                }}
              >
                <span />
              </span>
            ))}
          </div>
          <div className="lofi-steam" />
        </div>
      )}
      {theme !== 'lofi' && !imageUrl && (
        <SceneVideo key={theme} theme={theme} />
      )}
    </div>
  )
}

export default Landscape
