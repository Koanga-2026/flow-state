// Pseudocode:
//   notify(message)
//     -> show the message
//     -> cancel any earlier hide timer
//     -> start a new timer that clears the message after `durationMs`
//   when the component unmounts -> cancel the timer

import { useCallback, useEffect, useRef, useState } from 'react'

export type Notify = (message: string) => void

// A message that shows for a few seconds, then clears itself
export default function useToast(durationMs = 4500) {
  const [toast, setToast] = useState('')
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined)

  const notify = useCallback<Notify>(
    (message) => {
      setToast(message)
      clearTimeout(timeout.current)
      timeout.current = setTimeout(() => setToast(''), durationMs)
    },
    [durationMs],
  )

  useEffect(() => () => clearTimeout(timeout.current), [])

  return { toast, notify }
}
