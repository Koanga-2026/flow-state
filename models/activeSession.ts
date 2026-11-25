export type Phase = 'focus' | 'break' | 'ready'

// The running timer, kept in the browser (and localStorage) only
export interface ActiveSession {
  id: number
  focus: number // focus length in minutes
  rest: number // break length in minutes
  phase: Phase
  deadline: number // timestamp (ms) when the current phase ends
  paused: boolean
  remaining: number // seconds left, only meaningful while paused
  total: number // focus seconds completed in earlier intervals
  intervals: number // completed focus intervals
}
