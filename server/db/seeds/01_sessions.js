// Pseudocode:
//   delete every session
//   -> insert three sample sessions for "alice" (two finished, one
//      unfinished) and one for "bob", so tests can check people only
//      see their own. Real sign-ins have their own ids, so they start empty.
//   -> on Postgres, move the id counter past the sample ids

export async function seed(knex) {
  await knex('sessions').del()
  await knex('sessions').insert([
    {
      id: 1,
      user_id: 'auth0|alice',
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'forest',
      intervals_completed: 2,
      total_focus_seconds: 3000,
      started_at: '2026-11-20T09:00:00.000Z',
      ended_at: '2026-11-20T10:00:00.000Z',
      created_at: '2026-11-20T09:00:00.000Z',
    },
    {
      id: 2,
      user_id: 'auth0|alice',
      focus_minutes: 50,
      break_minutes: 10,
      theme: 'ocean',
      intervals_completed: 1,
      total_focus_seconds: 3000,
      started_at: '2026-11-21T14:00:00.000Z',
      ended_at: '2026-11-21T15:00:00.000Z',
      created_at: '2026-11-21T14:00:00.000Z',
    },
    {
      id: 3,
      user_id: 'auth0|alice',
      focus_minutes: 15,
      break_minutes: 3,
      theme: 'dusk',
      intervals_completed: 0,
      total_focus_seconds: 420,
      started_at: '2026-11-22T20:00:00.000Z',
      ended_at: null,
      created_at: '2026-11-22T20:00:00.000Z',
    },
    {
      id: 4,
      user_id: 'auth0|bob',
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'lofi',
      intervals_completed: 1,
      total_focus_seconds: 1500,
      started_at: '2026-11-23T08:00:00.000Z',
      ended_at: '2026-11-23T08:30:00.000Z',
      created_at: '2026-11-23T08:00:00.000Z',
    },
  ])
  // Postgres does not move its id counter when ids are given, so point it
  // past the seeded rows or the next new session would reuse id 1
  if (knex.client.config.client === 'pg') {
    await knex.raw(
      "SELECT setval(pg_get_serial_sequence('sessions', 'id'), (SELECT MAX(id) FROM sessions))",
    )
  }
}
