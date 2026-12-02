// Pseudocode:
//   render the home section
//   -> show the selected theme as the backdrop to its name
//   -> the start form on the other, passing the theme and start handlers through

import type { RefObject } from 'react'
import type { Theme } from '../../models/session'
import Intro from './Intro'
import SetupForm from './SetupForm'

interface Props {
  theme: Theme
  isDisabled: boolean
  onThemeChange: (theme: Theme) => void
  onStart: (focus: number, rest: number) => void
  startRef?: RefObject<HTMLButtonElement>
}

// The screen shown when no session is running
function Home({ theme, isDisabled, onThemeChange, onStart, startRef }: Props) {
  return (
    <section id="home">
      <div className="home-scene" data-scene={theme}>
        <Intro theme={theme} />
      </div>
      <SetupForm
        theme={theme}
        isDisabled={isDisabled}
        onThemeChange={onThemeChange}
        onStart={onStart}
        startRef={startRef}
      />
    </section>
  )
}

export default Home
