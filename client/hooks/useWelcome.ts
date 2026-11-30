// Pseudocode:
//   start of a visit -> 'showing'
//   enter -> remember the visit, then 'leaving' while the screen zooms away
//         -> 'done' when that ends (straight away with reduced motion)
//   skip  -> remember the visit and go to 'done', with no farewell
//   later in the same visit -> 'done' from the start

import { useCallback, useEffect, useState } from 'react'
import { hasSeenWelcome, markWelcomeSeen } from '../lib/welcomeStorage'

export type WelcomeState = 'showing' | 'leaving' | 'done'

// Matches the animation in welcome.css
export const LEAVE_MS = 900

export default function useWelcome() {
  const [welcome, setWelcome] = useState<WelcomeState>(() =>
    hasSeenWelcome() ? 'done' : 'showing',
  )

  const enter = useCallback(() => {
    markWelcomeSeen()
    const prefersLessMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches
    setWelcome(prefersLessMotion ? 'done' : 'leaving')
  }, [])

  const skip = useCallback(() => {
    markWelcomeSeen()
    setWelcome('done')
  }, [])

  useEffect(() => {
    if (welcome !== 'leaving') return
    const timeout = setTimeout(() => setWelcome('done'), LEAVE_MS)
    return () => clearTimeout(timeout)
  }, [welcome])

  return { welcome, enter, skip }
}
