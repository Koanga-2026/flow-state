// Pseudocode:
//   up   -> create the sessions table:
//             id, focus and break minutes, theme,
//             intervals completed, total focus seconds,
//             optional image and music links,
//             started, ended (empty until finished) and created times
//   down -> drop the sessions table (undo)

export async function up(knex) {
  await knex.schema.createTable('sessions', (table) => {
    table.increments('id').primary()
    table.integer('focus_minutes').notNullable()
    table.integer('break_minutes').notNullable()
    table.string('theme').notNullable().defaultTo('forest')
    table.integer('intervals_completed').notNullable().defaultTo(0)
    table.integer('total_focus_seconds').notNullable().defaultTo(0)
    table.string('image_url')
    table.string('audio_url')
    // Times are ISO strings (e.g. 2026-11-25T03:00:00.000Z) so SQLite and
    // Postgres return exactly what was saved, time zone included
    table.string('started_at').notNullable()
    table.string('ended_at')
    table.string('created_at').notNullable()
  })
}

export async function down(knex) {
  await knex.schema.dropTable('sessions')
}
