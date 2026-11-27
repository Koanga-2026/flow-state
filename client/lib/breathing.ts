// Pseudocode:
//   map elapsed break time to four equal sides of the breathing square
// Four seconds per side: inhale, hold, exhale, hold.
// The edited recording follows the same 16-second square.
export const BREATH_CYCLE_SECONDS = 16
const DURATIONS = [4, 4, 4, 4]

export function breathingPosition(elapsed: number) {
  let offset = Math.max(0, elapsed) % BREATH_CYCLE_SECONDS
  for (let step = 0; step < DURATIONS.length; step++) {
    const duration = DURATIONS[step]
    if (offset < duration || step === DURATIONS.length - 1)
      return {
        step,
        progress: offset / duration,
        seconds: Math.ceil(duration - offset),
      }
    offset -= duration
  }
  return { step: 0, progress: 0, seconds: 2 }
}
