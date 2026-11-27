// Pseudocode:
//   list the themes and the longest allowed focus and break lengths
//   SessionData   -> what the client sends to start a session
//   Session       -> a saved row from the database (adds id, progress, times)
//   SessionUpdate -> the fields a PATCH is allowed to change
//   both the client and the server import these, so they always agree

// Lofi comes first: it is the default atmosphere
export const THEMES = ['lofi', 'forest', 'ocean', 'dusk'] as const
export type Theme = (typeof THEMES)[number]

// Limits shared by the start form and the API validation
export const MAX_FOCUS_MINUTES = 180
export const MAX_BREAK_MINUTES = 60

// What the client sends to start a session
export interface SessionData {
  focus_minutes: number
  break_minutes: number
  theme: Theme
  image_url?: string | null
  audio_url?: string | null
}

// A session as saved in the database
export interface Session extends SessionData {
  id: number
  image_url: string | null
  audio_url: string | null
  intervals_completed: number
  total_focus_seconds: number
  started_at: string
  ended_at: string | null
  created_at: string
}

// The fields PATCH /api/v1/sessions/:id may change
export type SessionUpdate = Partial<
  Pick<
    Session,
    | 'intervals_completed'
    | 'total_focus_seconds'
    | 'ended_at'
    | 'image_url'
    | 'audio_url'
  >
>
