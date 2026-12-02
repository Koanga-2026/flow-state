// Pseudocode:
//   fill the screen with soft grey, the logo and a short line
//   the logo's waves drift into place, then the words fade in (welcome.css)
//   once that has played -> onEnter, by itself (sooner with reduced motion)
//   to skip it: click anywhere, swipe up, or press Enter, Space or Escape,
//   as a quiet line near the bottom says
//   while leaving -> the logo zooms in and the screen fades, hidden from
//   screen readers, with the home page already usable underneath

import { useEffect, useRef } from 'react'
import type { TouchEvent } from 'react'
import LogoMark from './LogoMark'
import '../styles/welcome.css'

interface Props {
  isLeaving: boolean
  onEnter: () => void
}

// Long enough for the arrival in welcome.css (2.2s) and a moment to read it
export const SHOW_MS = 3200
export const SHOW_MS_REDUCED = 1800

const SKIP_KEYS = ['Enter', ' ', 'Escape']

// Far enough to be a deliberate swipe rather than a wobbly tap
const SWIPE_PIXELS = 50

function Welcome({ isLeaving, onEnter }: Props) {
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  // A ref, so a re-render doesn't restart the timer
  const onEnterRef = useRef(onEnter)

  useEffect(() => {
    onEnterRef.current = onEnter
  }, [onEnter])

  useEffect(() => {
    if (isLeaving) return
    const prefersLessMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const timeout = setTimeout(
      () => onEnterRef.current(),
      prefersLessMotion ? SHOW_MS_REDUCED : SHOW_MS,
    )
    function handleKeyDown(event: KeyboardEvent) {
      if (SKIP_KEYS.includes(event.key)) onEnterRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isLeaving])

  function handleTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    // A second finger means zooming, not swiping
    touchStart.current =
      event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
  }

  function handleTouchEnd(event: TouchEvent) {
    if (!touchStart.current) return
    const touch = event.changedTouches[0]
    const up = touchStart.current.y - touch.clientY
    const sideways = Math.abs(touch.clientX - touchStart.current.x)
    touchStart.current = null
    if (up >= SWIPE_PIXELS && up > sideways) onEnter()
  }

  return (
    <section
      className="welcome"
      data-leaving={isLeaving}
      aria-hidden={isLeaving}
      aria-labelledby="welcome-title"
      onClick={onEnter}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <LogoMark />
      <div className="welcome-words">
        <h1 id="welcome-title">Flowstate</h1>
        <p>Room to focus. Room to breathe.</p>
        <p className="welcome-skip">Tap or press Enter to skip</p>
      </div>
    </section>
  )
}

export default Welcome
