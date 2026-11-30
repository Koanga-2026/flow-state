// Pseudocode:
//   list who can see a flow: only its owner (private) or everyone (public)
//   Flow          -> a saved recipe for a session, owned by one user
//   FlowFavourite -> one user's favourite of one flow

import type { Theme } from './session'

// Private comes first: it is the default
export const VISIBILITIES = ['private', 'public'] as const
export type Visibility = (typeof VISIBILITIES)[number]

// A flow as saved in the database
export interface Flow {
  id: number
  user_id: string // the owner
  name: string
  focus_minutes: number
  break_minutes: number
  theme: Theme
  image_url: string | null
  audio_url: string | null
  visibility: Visibility
  created_at: string
  updated_at: string
}

export interface FlowFavourite {
  user_id: string
  flow_id: number
  created_at: string
}
