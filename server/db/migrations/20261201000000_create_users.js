// Pseudocode:
//   up   -> create the users table: the Auth0 id, an optional display name
//           and when they joined
//        -> add a user for everyone who already owns a session
//        -> link sessions to users: deleting a user deletes their sessions,
//           and a changed id is updated everywhere
//           (older sessions with no owner are kept, still with no owner)
//   down -> unlink sessions and drop the users table (undo)

export async function up(knex) {
  await knex.schema.createTable('users', (table) => {
    table.string('id').primary()
    table.string('display_name')
    table.string('created_at').notNullable()
  })

  const owners = await knex('sessions')
    .whereNotNull('user_id')
    .groupBy('user_id')
    .select('user_id as id')
    .min('created_at as created_at')
  if (owners.length > 0) await knex.batchInsert('users', owners, 100)

  await knex.schema.alterTable('sessions', (table) => {
    table
      .foreign('user_id')
      .references('users.id')
      .onDelete('CASCADE')
      .onUpdate('CASCADE')
  })
}

export async function down(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.dropForeign('user_id')
  })
  await knex.schema.dropTable('users')
}
