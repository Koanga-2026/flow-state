// Pseudocode:
//   render the home section
//   -> the welcome text on one side
//   -> the start form on the other, passing the theme and start handlers through

import type { Theme } from '../../models/session'
import Intro from './Intro'
import SetupForm from './SetupForm'

interface Props {
  theme: Theme
  isDisabled: boolean
  onThemeChange: (theme: Theme) => void
  onStart: (focus: number, rest: number) => void
}

// The screen shown when no session is running
function Home({ theme, isDisabled, onThemeChange, onStart }: Props) {
  return (
    <section id="home">
      <Intro />
      <SetupForm
        theme={theme}
        isDisabled={isDisabled}
        onThemeChange={onThemeChange}
        onStart={onStart}
      />
    </section>
  )
}

export default Home
