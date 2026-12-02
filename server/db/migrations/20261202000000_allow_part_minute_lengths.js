// Pseudocode:
//   up   -> let the focus and break lengths of sessions and flows be part
//           of a minute (e.g. 0.1 = 6 seconds), so a whole session can be
//           shown quickly; existing whole minutes stay as they are
//   down -> round lengths to whole minutes (at least 1) and store them as
//           whole numbers again (undo)
//   only Postgres (live) changes column type: SQLite (local) already keeps
//   0.1 as 0.1 in a whole-number column, and changing a type there rebuilds
//   the table, which would delete every favourite linked to a flow

const TABLES = ['sessions', 'flows']
const COLUMNS = ['focus_minutes', 'break_minutes']

function isPostgres(knex) {
  return knex.client.config.client === 'pg'
}

export async function up(knex) {
  if (!isPostgres(knex)) return
  for (const name of TABLES) {
    await knex.schema.alterTable(name, (table) => {
      for (const column of COLUMNS) table.double(column).notNullable().alter()
    })
  }
}

export async function down(knex) {
  for (const name of TABLES) {
    for (const column of COLUMNS) {
      await knex(name).update({
        // CASE works in both SQLite and Postgres
        [column]: knex.raw('CASE WHEN ?? < 1 THEN 1 ELSE round(??) END', [
          column,
          column,
        ]),
      })
    }
    if (!isPostgres(knex)) continue
    await knex.schema.alterTable(name, (table) => {
      for (const column of COLUMNS) table.integer(column).notNullable().alter()
    })
  }
}
