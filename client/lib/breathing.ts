// Pseudocode:
//   map elapsed break time to four equal steps of the breathing cycle
// Four seconds per step: inhale, hold, exhale, hold.
// The edited recording follows the same 16-second cycle.
export const BREATH_STEP_SECONDS = 4
export const BREATH_CYCLE_SECONDS = BREATH_STEP_SECONDS * 4

export function breathingPosition(elapsed: number) {
  const offset = Math.max(0, elapsed) % BREATH_CYCLE_SECONDS
  const step = Math.floor(offset / BREATH_STEP_SECONDS)
  const stepOffset = offset % BREATH_STEP_SECONDS
  return {
    step,
    progress: stepOffset / BREATH_STEP_SECONDS,
    seconds: Math.ceil(BREATH_STEP_SECONDS - stepOffset),
  }
}
