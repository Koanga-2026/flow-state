import type { Session, SessionData, SessionUpdate } from '../../models/session'
import connection from './connection'
import { getFlowById } from './flows'
import { ensureUser } from './users'

// Pseudocode:
//   every function takes the signed-in user's id and only touches that
//   user's sessions, so nobody can see, change or delete someone else's
//
//   getSessions        -> select all of this user's sessions, newest first
//   getSessionById     -> select one of this user's sessions (or undefined)
//   addSession         -> save the owner as a user if they are new,
//                         look up the flow it was started from, if any: one
//                         that is not theirs (or is gone) is left out,
//                         stamp started_at/created_at with "now" and the
//                         owner, insert, return the saved row
//   updateSessionById  -> update only the given fields, return rows changed
//   deleteSessionById  -> delete where id matches, return rows deleted
//
// Nothing is deleted automatically: the log shows the latest five, and the
// full history stays for insights (and a "show all" button later).
//
// Every function takes an optional `db` so tests can pass their own
// connection.

export async function getSessions(
  userId: string,
  db = connection,
): Promise<Session[]> {
  return db('sessions')
    .select('*')
    .where({ user_id: userId })
    .orderBy('id', 'desc')
}

export async function getSessionById(
  id: number,
  userId: string,
  db = connection,
): Promise<Session | undefined> {
  return db('sessions').where({ id, user_id: userId }).first()
}

export async function addSession(
  data: SessionData,
  userId: string,
  db = connection,
): Promise<Session> {
  await ensureUser(userId, db)
  const flow = data.flow_id
    ? await getFlowById(data.flow_id, userId, db)
    : undefined
  // ISO strings keep the time zone, so the browser shows local times correctly
  const now = new Date().toISOString()
  const [session] = await db('sessions')
    .insert({
      ...data,
      flow_id: flow?.id ?? null,
      // Copied, so renaming or deleting the flow leaves history as it was
      flow_name: flow?.name ?? null,
      user_id: userId,
      started_at: now,
      created_at: now,
    })
    .returning('*')
  return session
}

export async function updateSessionById(
  id: number,
  userId: string,
  changes: SessionUpdate,
  db = connection,
): Promise<number> {
  return db('sessions').where({ id, user_id: userId }).update(changes)
}

export async function deleteSessionById(
  id: number,
  userId: string,
  db = connection,
): Promise<number> {
  return db('sessions').where({ id, user_id: userId }).delete()
}
