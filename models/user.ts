// Pseudocode:
//   User -> a saved row from the users table: the Auth0 id, an optional
//           display name and when they joined
//   pictureOf -> the picture to show: their own, then their sign-in
//                account's, then the default

export const DEFAULT_PROFILE_PICTURE = '/images/default-avatar.svg'

export interface UserProfile {
  display_name: string | null
  picture_url: string | null
}

// The header and the Profile page both show it, so they always agree
export function pictureOf(
  profile: UserProfile | undefined,
  accountPicture: string | undefined,
): string {
  return profile?.picture_url || accountPicture || DEFAULT_PROFILE_PICTURE
}

export interface User extends UserProfile {
  id: string // the Auth0 id, e.g. google-oauth2|1234
  created_at: string
}
