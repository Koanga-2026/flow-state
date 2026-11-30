import { useEffect, useRef, useState } from 'react'

// Pseudocode:
//   every `intervalMs` (and whenever the tab becomes visible again)
//   -> store the current time so the screen re-renders
//   -> call onTick with that time
//
// Expose the timestamp setter so user actions can update the clock immediately.
// Browsers slow timers in hidden tabs, which is
// why the timer itself uses deadlines rather than counting ticks.
export default function useClock(
  onTick: (now: number) => void,
  intervalMs = 250,
) {
  const [now, setNow] = useState(Date.now)
  const onTickRef = useRef(onTick)

  useEffect(() => {
    onTickRef.current = onTick
  })

  useEffect(() => {
    function tick() {
      const timestamp = Date.now()
      setNow(timestamp)
      onTickRef.current(timestamp)
    }
    function handleVisibilityChange() {
      if (!document.hidden) tick()
    }
    const interval = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [intervalMs])

  return { now, setNow }
}
