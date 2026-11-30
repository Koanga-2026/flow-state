// Pseudocode:
//   up   -> create the flows table: a saved recipe for a session
//             owner, name, focus and break minutes, theme,
//             optional image and music links,
//             private or public (private unless shared), created and
//             updated times
//           deleting a user deletes their flows
//   down -> drop the flows table (undo)

export async function up(knex) {
  await knex.schema.createTable('flows', (table) => {
    table.increments('id').primary()
    table
      .string('user_id')
      .notNullable()
      .references('users.id')
      .onDelete('CASCADE')
      .onUpdate('CASCADE')
      .index()
    table.string('name').notNullable()
    table.integer('focus_minutes').notNullable()
    table.integer('break_minutes').notNullable()
    table.string('theme').notNullable()
    table.text('image_url')
    table.text('audio_url')
    // Text rather than a boolean, which SQLite returns as 0 or 1
    table
      .string('visibility')
      .notNullable()
      .defaultTo('private')
      .checkIn(['private', 'public'])
      .index()
    table.string('created_at').notNullable()
    table.string('updated_at').notNullable()
  })
}

export async function down(knex) {
  await knex.schema.dropTable('flows')
}
