// Pseudocode:
//   User -> a saved row from the users table: the Auth0 id, an optional
//           display name and when they joined

export const DEFAULT_PROFILE_PICTURE = '/images/default-avatar.svg'

export interface UserProfile {
  display_name: string | null
  picture_url: string | null
}

export interface User extends UserProfile {
  id: string // the Auth0 id, e.g. google-oauth2|1234
  created_at: string
}
