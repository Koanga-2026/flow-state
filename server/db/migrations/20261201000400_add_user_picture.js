// Pseudocode:
//   add or remove the optional custom profile picture URL on each user

export async function up(knex) {
  await knex.schema.alterTable('users', (table) => {
    table.text('picture_url')
  })
}

export async function down(knex) {
  // Keep the users table in place so SQLite cannot cascade deletes to sessions.
  await knex.raw('ALTER TABLE ?? DROP COLUMN ??', ['users', 'picture_url'])
}
