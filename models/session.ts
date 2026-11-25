export type Theme = 'forest' | 'ocean' | 'dusk'
export type Phase = 'focus' | 'break' | 'ready'

export interface SessionRecord {
  id: number
  focus_minutes: number
  break_minutes: number
  theme: Theme
  started_at: string
  ended_at: string | null
  intervals_completed: number
  total_focus_seconds: number
}

export interface ActiveSession {
  id: number
  focus: number
  rest: number
  phase: Phase
  deadline: number
  paused: boolean
  remaining: number
  total: number
  intervals: number
}
