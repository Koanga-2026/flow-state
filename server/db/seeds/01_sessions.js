// Pseudocode:
//   delete every session
//   -> insert three sample sessions (two finished, one unfinished)
//   -> on Postgres, move the id counter past the sample ids

export async function seed(knex) {
  await knex('sessions').del()
  await knex('sessions').insert([
    {
      id: 1,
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
      focus_minutes: 15,
      break_minutes: 3,
      theme: 'dusk',
      intervals_completed: 0,
      total_focus_seconds: 420,
      started_at: '2026-11-22T20:00:00.000Z',
      ended_at: null,
      created_at: '2026-11-22T20:00:00.000Z',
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
