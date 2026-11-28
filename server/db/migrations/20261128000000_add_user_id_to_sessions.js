// Pseudocode:
//   up   -> add user_id to sessions: the Auth0 id of the person who owns it
//           (e.g. google-oauth2|1234). Indexed, because every query filters
//           by it. Older rows have no owner, so they stay hidden from everyone.
//   down -> remove the column (undo)

export async function up(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.string('user_id').index()
  })
}

export async function down(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.dropColumn('user_id')
  })
}
