// Pseudocode:
//   up   -> add to sessions: the name of the flow it was started from, as it
//           was at the time (empty if none), so renaming or deleting the flow
//           leaves history as it was
//   down -> remove the column (undo)

export async function up(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.string('flow_name')
  })
}

export async function down(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.dropColumn('flow_name')
  })
}
