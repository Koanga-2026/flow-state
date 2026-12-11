# Flowstate

Flowstate is a focus timer with guided breathing during breaks.

Built with React, TypeScript, React Query and Vite on the client, and
Express, Knex and TypeScript on the server.

## Design

- **Session** opens with four theme tiles: Lofi, Forest, Ocean, and Dusk.
  **Timer settings** contains the presets and editable focus and break
  durations. Its closed summary shows both durations.
- The selected theme sets the page backdrop and timer accent. Desktop
  shows a large preview with softly blurred edges. At 850px and below,
  the preview is hidden and navigation moves to a fixed bottom bar.
- During focus, a translucent progress ring shows the countdown and the
  current interval, such as **Flow 01**. During guided breaks, a glowing
  circle expands and contracts behind the timer. Each inhale, hold,
  exhale, and second hold lasts four seconds.
- **Flows** lists your saved flows: a name, theme, focus and break length,
  and optionally your own picture and music in place of the theme's. **Use**
  starts a session straight away. Flows need sign-in.
- After a signed-in session with some focus, **How did that feel?** asks for
  a rating from Rough (1) to Great (5), or **Skip**. History shows it beside
  the session, and Insights shows the
  average and the best rated flows and themes.
- **History** and **Insights** are separate pages. History displays
  saved sessions directly on the page backdrop. Insights shows the
  focus streak and activity chart.

## Run it locally

Requires Node.js 24 (see `.nvmrc`) and npm.

```sh
npm install
npm run knex seed:run   # optional: add sample sessions
npm run dev
```

`npm run dev` applies any new migrations, then starts Vite on
http://localhost:5173 and the API on http://localhost:3000 (Vite proxies
`/api` to it). Copy `.env.example` to `.env` and add the track URLs to
hear music, or to change the API port.

## Scripts

| Command                       | What it does                                 |
| ----------------------------- | -------------------------------------------- |
| `npm run dev`                 | Client and API with live reload              |
| `npm test`                    | Run every test once (`test:watch` to watch)  |
| `npm run typecheck`           | Check types                                  |
| `npm run lint` / `format`     | ESLint / Prettier                            |
| `npm run build`               | Type-check and build the client into `dist/` |
| `npm start`                   | Serve the built app and API in production    |
| `npm run knex migrate:latest` | Apply database migrations                    |
| `npm run knex seed:run`       | Reset the database to the sample sessions    |

## Deploy to Render

1. Create a **PostgreSQL** database on Render and copy its _Internal
   Database URL_.
2. Create a **Web Service** from this repo with:
   - Build command:
     `npm ci --include=dev && npm run build && npm run knex migrate:latest`
   - Start command: `npm start`
   - Environment: `NODE_ENV=production`, `DATABASE_URL=<the URL above>`,
     and `VITE_BREAK_TRACK_URL` (the public R2 URL of the break music).
     Vite builds the track URL into the client, so redeploy after
     changing it. Focus music is made in the browser and needs no file.

Uploaded pictures and music are kept in Cloudflare R2. Set the five `R2_`
settings from `.env.example` on Render (no rebuild needed, only a restart).
Without them, uploads answer 503 and everything else works. In development
they go in `./uploads` instead.

Development and tests use SQLite (`server/db/dev.sqlite3` and an
in-memory database). Production uses Postgres, so data survives
restarts.

## API

| Method | Route                   | Body                                                                                                | Response           |
| ------ | ----------------------- | --------------------------------------------------------------------------------------------------- | ------------------ |
| GET    | `/api/v1/sessions`      |                                                                                                     | 200, newest first  |
| GET    | `/api/v1/sessions/:id`  |                                                                                                     | 200 or 404         |
| POST   | `/api/v1/sessions`      | `focus_minutes`, `break_minutes`, `theme?`, `image_url?`, `audio_url?`, `flow_id?`                  | 201 with session   |
| PATCH  | `/api/v1/sessions/:id`  | any of `intervals_completed`, `total_focus_seconds`, `ended_at`, `image_url`, `audio_url`, `rating` | 204 or 404         |
| DELETE | `/api/v1/sessions/:id`  |                                                                                                     | 204 or 404         |
| GET    | `/api/v1/flows`         |                                                                                                     | 200, newest first  |
| POST   | `/api/v1/flows`         | `name`, `focus_minutes`, `break_minutes`, `theme`, `image_url?`, `audio_url?`                       | 201 with flow      |
| PATCH  | `/api/v1/flows/:id`     | any of `name`, `focus_minutes`, `break_minutes`, `theme`, `image_url?`, `audio_url?`                | 204 or 404         |
| DELETE | `/api/v1/flows/:id`     |                                                                                                     | 204 or 404         |
| POST   | `/api/v1/uploads/:kind` | the file itself; kind is `picture` (JPEG, 5 MB) or `music` (MP3, M4A, WAV, 20 MB)                   | 201 with `{ url }` |
| DELETE | `/api/v1/uploads`       | `url` of an upload no flow uses                                                                     | 204, 404 or 409    |

Every session and flow route needs sign-in (401 without it), and only
reaches your own. Invalid input gets a 400 and server errors a 500, both with a
`{ message }` body.

## Database

| Table             | What it holds                                                                    |
| ----------------- | -------------------------------------------------------------------------------- |
| `users`           | One row per Auth0 id, with an optional display name                              |
| `sessions`        | Each focus session, its owner, optional flow (with its name then) and 1–5 rating |
| `flows`           | Saved recipes for a session, private unless shared                               |
| `flow_favourites` | Which user favourited which flow, once each                                      |

- A flow's score is the average rating of the sessions started from it.
- Editing or deleting a flow leaves its past sessions unchanged.
- Deleting a user deletes their sessions, flows and favourites.
- `npm run knex seed:run` replaces every user, session and flow.

## Folder structure

```
client/
  apis/        fetch functions, one per API route
  components/  React components, one per file
  hooks/       React Query hooks and the session, clock and music hooks
  lib/         pure helpers: timer maths, formatting, recovery storage
  styles/      CSS
server/
  db/          Knex connection, migrations, seeds and query functions
  routes/      Express routers
  validators/  request body checks
  server.ts    Express app
  index.ts     starts the server
models/        TypeScript types shared by client and server
tests/
  client/      tests for client code, same folders as client/
  server/      tests for server code, same folders as server/
  helpers/     shared test helpers (fake fetch, fixtures)
```

Each test file mirrors the path of the code it tests, e.g.
`client/lib/timer.ts` is tested by `tests/client/lib/timer.test.ts`.
See `CONVENTIONS.md` in the team docs for code style and commit rules.

## Team

FlowState was created by:

- **Brandon Bisson** ([@brandon-bisson](https://github.com/brandon-bisson))
- **Chris Barclay** ([@Chris-Barclay-git](https://github.com/Chris-Barclay-git))
- **Josh Davis** ([@joshdavis1771](https://github.com/joshdavis1771))

The name, concept and original vision came from **Brandon Bisson**, who
leads the project as product owner. The app was designed and built
together by all three of us in live collaborative sessions, with everyone
shaping the UI and adding features as we went.

FlowState is a shared team project. Any public release, sale or use beyond
personal portfolios needs the agreement of all three creators.
