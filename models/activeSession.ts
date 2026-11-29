// Pseudocode:
//   describe the timer that runs in the browser:
//     which session it belongs to, focus and break lengths,
//     the current phase, when the phase ends, whether it is paused,
//     and the focus time and intervals completed so far
//   this shape is also what gets saved to localStorage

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

// A guest's timer has no saved row, so it uses this id instead of one from
// the database. Real ids start at 1, so it never clashes.
export const GUEST_SESSION_ID = 0
