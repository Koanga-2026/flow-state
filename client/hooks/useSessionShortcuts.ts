// Pseudocode:
//   while a focus or break is running, listen for keys on the page
//     Space -> pause or resume
//     M     -> mute or unmute
//   leave keys alone while a button, link or text box has focus (Space
//   already presses a focused button) or a modifier key is held

import { useEffect, useRef } from 'react'

interface Shortcuts {
  isEnabled: boolean
  onPause: () => void
  onToggleSound: () => void
}

function isControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('button, a, input, textarea, select, summary') !== null
  )
}

export default function useSessionShortcuts({
  isEnabled,
  onPause,
  onToggleSound,
}: Shortcuts) {
  // The latest handlers, so the listener isn't replaced on every clock tick
  const handlers = useRef({ onPause, onToggleSound })
  handlers.current = { onPause, onToggleSound }

  useEffect(() => {
    if (!isEnabled) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
      if (isControl(event.target)) return
      if (event.key === ' ') {
        event.preventDefault()
        handlers.current.onPause()
      } else if (event.key === 'm' || event.key === 'M') {
        handlers.current.onToggleSound()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isEnabled])
}
