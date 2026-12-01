// Pseudocode:
//   list who can see a flow: only its owner (private) or everyone (public)
//   the longest allowed flow name
//   FlowData      -> what the client sends to create a flow
//   FlowUpdate    -> the fields a PATCH is allowed to change
//   Flow          -> a saved recipe for a session, owned by one user
//   FlowFavourite -> one user's favourite of one flow

import type { Theme } from './session'

// Private comes first: it is the default
export const VISIBILITIES = ['private', 'public'] as const
export type Visibility = (typeof VISIBILITIES)[number]

// Shared by the flow form and the API validation
export const MAX_FLOW_NAME_LENGTH = 60

// What the client sends to create a flow
export interface FlowData {
  name: string
  focus_minutes: number
  break_minutes: number
  theme: Theme
  image_url?: string | null // their own picture, instead of the theme's
  audio_url?: string | null // their own music, instead of the theme's
}

// The fields PATCH /api/v1/flows/:id may change
export type FlowUpdate = Partial<FlowData>

// A flow as saved in the database
export interface Flow extends FlowData {
  id: number
  user_id: string // the owner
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
