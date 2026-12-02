// Pseudocode:
//   while a focus or break is running, listen for keys on the page
//     Space -> pause or resume, even when a button has focus (so Space on a
//              focused Finish pauses instead of ending the session)
//     M     -> mute or unmute
//   leave keys alone while typing in a text box, or with a modifier key held

import { useEffect, useRef } from 'react'

interface Shortcuts {
  isEnabled: boolean
  onPause: () => void
  onToggleSound: () => void
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return true
  if (target instanceof HTMLSelectElement) return true
  if (!(target instanceof HTMLInputElement)) return false
  return !['button', 'checkbox', 'radio', 'range', 'submit'].includes(
    target.type,
  )
}

function isShortcut(event: KeyboardEvent): boolean {
  return (
    !event.altKey && !event.ctrlKey && !event.metaKey && !isTyping(event.target)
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
      if (!isShortcut(event)) return
      if (event.key === ' ') {
        // Stops a focused button from also being pressed
        event.preventDefault()
        if (!event.repeat) handlers.current.onPause()
      } else if ((event.key === 'm' || event.key === 'M') && !event.repeat) {
        handlers.current.onToggleSound()
      }
    }
    // Some browsers press a focused button when Space is let go
    function handleKeyUp(event: KeyboardEvent) {
      if (event.key === ' ' && isShortcut(event)) event.preventDefault()
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('keyup', handleKeyUp)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('keyup', handleKeyUp)
    }
  }, [isEnabled])
}
