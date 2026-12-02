// Pseudocode:
//   list the themes, the longest allowed focus and break lengths, and the
//   highest rating
//   SessionData   -> what the client sends to start a session
//   Session       -> a saved row from the database (adds id, owner, flow name,
//                    rating, reflection, progress, times)
//   SessionUpdate -> the fields a PATCH is allowed to change
//   both the client and the server import these, so they always agree

// Lofi comes first: it is the default atmosphere
export const THEMES = ['lofi', 'forest', 'ocean', 'dusk'] as const
export type Theme = (typeof THEMES)[number]

// Limits shared by the start form and the API validation
export const MAX_FOCUS_MINUTES = 180
export const MAX_BREAK_MINUTES = 60
// Lengths go in tenths of a minute (6 seconds), so a whole session can be
// shown in under a minute
export const MIN_LENGTH_MINUTES = 0.1

// Ratings run from 1 (bad) to this (good)
export const MAX_RATING = 5
export const MAX_REFLECTION_LENGTH = 1000

// What the client sends to start a session
export interface SessionData {
  focus_minutes: number
  break_minutes: number
  theme: Theme
  image_url?: string | null
  audio_url?: string | null
  flow_id?: number | null // the flow it was started from
}

// A session as saved in the database
export interface Session extends SessionData {
  id: number
  user_id: string // the Auth0 id of the person who owns it
  flow_id: number | null // null once the flow is deleted
  flow_name: string | null // the flow's name when the session started
  rating: number | null // 1 to 5, given once it is finished
  reflection: string | null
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
    | 'rating'
    | 'reflection'
  >
>
