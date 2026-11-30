// Pseudocode:
//   up   -> create the flow_favourites table: which user favourited which
//           flow, at most once each
//           deleting the user or the flow deletes the favourite
//   down -> drop the flow_favourites table (undo)

export async function up(knex) {
  await knex.schema.createTable('flow_favourites', (table) => {
    table
      .string('user_id')
      .notNullable()
      .references('users.id')
      .onDelete('CASCADE')
      .onUpdate('CASCADE')
    table
      .integer('flow_id')
      .unsigned()
      .notNullable()
      .references('flows.id')
      .onDelete('CASCADE')
      .index()
    table.string('created_at').notNullable()
    table.primary(['user_id', 'flow_id'])
  })
}

export async function down(knex) {
  await knex.schema.dropTable('flow_favourites')
}
