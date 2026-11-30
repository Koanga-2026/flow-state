// Pseudocode:
//   delete every flow
//   -> insert a private and a public flow for "alice" and a private one for
//      "bob", who favourites alice's public flow
//   -> on Postgres, move the id counter past the sample ids

export async function seed(knex) {
  await knex('flows').del()
  await knex('flows').insert([
    {
      id: 1,
      user_id: 'auth0|alice',
      name: 'Morning writing',
      focus_minutes: 40,
      break_minutes: 8,
      theme: 'lofi',
      visibility: 'private',
      created_at: '2026-11-24T09:00:00.000Z',
      updated_at: '2026-11-24T09:00:00.000Z',
    },
    {
      id: 2,
      user_id: 'auth0|alice',
      name: 'Deep ocean',
      focus_minutes: 50,
      break_minutes: 10,
      theme: 'ocean',
      visibility: 'public',
      created_at: '2026-11-24T10:00:00.000Z',
      updated_at: '2026-11-24T10:00:00.000Z',
    },
    {
      id: 3,
      user_id: 'auth0|bob',
      name: 'Quick reset',
      focus_minutes: 15,
      break_minutes: 3,
      theme: 'forest',
      visibility: 'private',
      created_at: '2026-11-25T08:00:00.000Z',
      updated_at: '2026-11-25T08:00:00.000Z',
    },
  ])
  await knex('flow_favourites').insert({
    user_id: 'auth0|bob',
    flow_id: 2,
    created_at: '2026-11-25T09:00:00.000Z',
  })
  // Postgres does not move its id counter when ids are given (see 01_sessions)
  if (knex.client.config.client === 'pg') {
    await knex.raw(
      "SELECT setval(pg_get_serial_sequence('flows', 'id'), (SELECT MAX(id) FROM flows))",
    )
  }
}
