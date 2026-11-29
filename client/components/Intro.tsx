// Pseudocode:
//   name the selected theme for assistive technology

import type { Theme } from '../../models/session'
import { capitalise } from '../lib/format'

interface Props {
  theme: Theme
}

function Intro({ theme }: Props) {
  return <h1 className="sr-only">{capitalise(theme)}</h1>
}

export default Intro
