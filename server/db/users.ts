import connection from './connection'

// Pseudocode:
//   ensureUser -> save this Auth0 id as a user if it is new; leave an
//                 existing user exactly as they are
//
// People sign up with Auth0, so the first we hear of them is when they save
// something. Call this before saving anything they will own.

export async function ensureUser(id: string, db = connection): Promise<void> {
  await db('users')
    .insert({ id, created_at: new Date().toISOString() })
    .onConflict('id')
    .ignore()
}
