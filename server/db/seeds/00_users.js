// Pseudocode:
//   delete every user (and so everything they own)
//   -> insert the sample users the other seeds use

export async function seed(knex) {
  await knex('users').del()
  await knex('users').insert([
    {
      id: 'auth0|alice',
      display_name: 'Alice',
      created_at: '2026-11-20T09:00:00.000Z',
    },
    {
      id: 'auth0|bob',
      display_name: 'Bob',
      created_at: '2026-11-23T08:00:00.000Z',
    },
  ])
}
