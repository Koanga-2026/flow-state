import type { Session, SessionData, SessionUpdate } from '../../models/session'
import connection from './connection'

// Pseudocode:
//   getSessions        -> select every session, newest first
//   getSessionById     -> select one session where id matches (or undefined)
//   addSession         -> stamp started_at/created_at with "now", insert,
//                         return the saved row
//   updateSessionById  -> update only the given fields, return rows changed
//   deleteSessionById  -> delete where id matches, return rows deleted
//
// Every function takes an optional `db` so tests can pass their own
// connection.

export async function getSessions(db = connection): Promise<Session[]> {
  return db('sessions').select('*').orderBy('id', 'desc')
}

export async function getSessionById(
  id: number,
  db = connection,
): Promise<Session | undefined> {
  return db('sessions').where({ id }).first()
}

export async function addSession(
  data: SessionData,
  db = connection,
): Promise<Session> {
  // ISO strings keep the time zone, so the browser shows local times correctly
  const now = new Date().toISOString()
  const [session] = await db('sessions')
    .insert({ ...data, started_at: now, created_at: now })
    .returning('*')
  return session
}

export async function updateSessionById(
  id: number,
  changes: SessionUpdate,
  db = connection,
): Promise<number> {
  return db.transaction(async (trx) => {
    const changed = await trx('sessions').where({ id }).update(changes)
    if (changed && changes.ended_at) {
      const older = await trx('sessions')
        .select('id')
        .whereNotNull('ended_at')
        .orderBy('id', 'desc')
        .offset(5)
      if (older.length)
        await trx('sessions')
          .whereIn(
            'id',
            older.map((session) => session.id),
          )
          .delete()
    }
    return changed
  })
}

export async function deleteSessionById(
  id: number,
  db = connection,
): Promise<number> {
  return db('sessions').where({ id }).delete()
}
