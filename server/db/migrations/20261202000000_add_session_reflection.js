// Add an optional reflection to the saved session.

export async function up(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.text('reflection')
  })
}

export async function down(knex) {
  await knex.schema.alterTable('sessions', (table) => {
    table.dropColumn('reflection')
  })
}
