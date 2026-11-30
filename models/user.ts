// Pseudocode:
//   User -> a saved row from the users table: the Auth0 id, an optional
//           display name and when they joined

export interface User {
  id: string // the Auth0 id, e.g. google-oauth2|1234
  display_name: string | null
  created_at: string
}
