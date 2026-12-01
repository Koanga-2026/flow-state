import type { Flow, FlowData, FlowUpdate } from '../../models/flow'
import connection from './connection'
import { ensureUser } from './users'

// Pseudocode:
//   every function takes the signed-in user's id and only touches that
//   user's flows, so nobody can see, change or delete someone else's
//
//   getFlows       -> select all of this user's flows, newest first
//   getFlowById    -> select one of this user's flows (or undefined)
//   addFlow        -> save the owner as a user if they are new,
//                     stamp created_at/updated_at with "now" and the owner,
//                     insert (private, the table's default),
//                     return the saved row
//   updateFlowById -> update only the given fields and updated_at,
//                     return rows changed
//   isFileInUse    -> does any of this user's flows use this picture or music?
//   deleteFlowById -> delete where id matches, return rows deleted
//                     (past sessions stay; the table only unlinks them)
//
// Every function takes an optional `db` so tests can pass their own
// connection.

export async function getFlows(
  userId: string,
  db = connection,
): Promise<Flow[]> {
  return db('flows')
    .select('*')
    .where({ user_id: userId })
    .orderBy('id', 'desc')
}

export async function getFlowById(
  id: number,
  userId: string,
  db = connection,
): Promise<Flow | undefined> {
  return db('flows').where({ id, user_id: userId }).first()
}

export async function addFlow(
  data: FlowData,
  userId: string,
  db = connection,
): Promise<Flow> {
  await ensureUser(userId, db)
  const now = new Date().toISOString()
  const [flow] = await db('flows')
    .insert({ ...data, user_id: userId, created_at: now, updated_at: now })
    .returning('*')
  return flow
}

export async function updateFlowById(
  id: number,
  userId: string,
  changes: FlowUpdate,
  db = connection,
): Promise<number> {
  return db('flows')
    .where({ id, user_id: userId })
    .update({ ...changes, updated_at: new Date().toISOString() })
}

export async function deleteFlowById(
  id: number,
  userId: string,
  db = connection,
): Promise<number> {
  return db('flows').where({ id, user_id: userId }).delete()
}

export async function isFileInUse(
  url: string,
  userId: string,
  db = connection,
): Promise<boolean> {
  const flow = await db('flows')
    .where({ user_id: userId })
    .andWhere((files) =>
      files.where('image_url', url).orWhere('audio_url', url),
    )
    .first('id')
  return flow !== undefined
}
