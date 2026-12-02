import connection from './connection'
import type { User, UserProfile } from '../../models/user'

// Pseudocode:
//   ensureUser -> save this Auth0 id as a user if it is new; leave an
//                 existing user exactly as they are
//   getProfile  -> their name and picture, or none of either
//   saveProfile -> save both, adding the user if they are new
//
// People sign up with Auth0, so the first we hear of them is when they save
// something. Call this before saving anything they will own.
//
// Every function takes an optional `db` so tests can pass their own
// connection.

export async function ensureUser(id: string, db = connection): Promise<void> {
  await db('users')
    .insert({ id, created_at: new Date().toISOString() })
    .onConflict('id')
    .ignore()
}

export async function getProfile(
  id: string,
  db = connection,
): Promise<UserProfile> {
  const profile = await db<User>('users')
    .where({ id })
    .first('display_name', 'picture_url')
  return profile ?? { display_name: null, picture_url: null }
}

export async function saveProfile(
  id: string,
  profile: UserProfile,
  db = connection,
): Promise<void> {
  await db('users')
    .insert({ id, created_at: new Date().toISOString(), ...profile })
    .onConflict('id')
    .merge(profile)
}
