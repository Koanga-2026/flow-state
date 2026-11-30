// Pseudocode:
//   up   -> add to sessions: the flow it was started from (if any) and the
//           rating given when it finished (1 to 5, if any)
//           deleting a flow keeps its sessions, just without the link
//   down -> remove both columns, which also removes the rating check (undo)

export async function up(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table
      .integer('flow_id')
      .unsigned()
      .references('flows.id')
      .onDelete('SET NULL')
      .index()
    table.integer('rating').checkBetween([1, 5])
  })
}

export async function down(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.dropForeign('flow_id')
    table.dropIndex('flow_id')
  })
  await knex.schema.alterTable('sessions', (table) => {
    table.dropColumns('flow_id', 'rating')
  })
}
