// Pseudocode:
//   display the flow's own picture, or the selected theme's still image behind the page
//   darken someone's own picture more, so the timer stays readable on it
//   blur and dim the image while setting up a session
//   use a softer contrast treatment during breaks

import type { Phase } from '../../models/activeSession'
import type { Theme } from '../../models/session'
import { sceneImage } from '../lib/sceneImage'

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
    />
  )
}

export default Landscape
