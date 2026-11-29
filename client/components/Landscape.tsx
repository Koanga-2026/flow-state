// Pseudocode:
//   display the selected still image behind the page
//   blur and dim the image while setting up a session
//   use a softer contrast treatment during breaks

import type { Phase } from '../../models/activeSession'
import type { Theme } from '../../models/session'

interface Props {
  theme: Theme
  phase?: Phase
}

function Landscape({ theme, phase }: Props) {
  return (
    <div
      className="session-art"
      data-scene={theme}
      data-phase={phase}
      aria-hidden="true"
    />
  )
}

export default Landscape
