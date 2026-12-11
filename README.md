<p align="center">
  <img src="brand/app-icon-1024.png" alt="Flowstate logo" width="96" />
</p>

<h1 align="center">Flowstate</h1>

<p align="center"><em>Room to focus. Room to breathe.</em></p>

<p align="center">
  <a href="https://flow-state-uo3k.onrender.com/"><strong>Try it live</strong></a>
</p>

Flowstate is a calm focus timer. Pick a scene, start a focus session, and
when it's time for a break, a guided breathing circle helps you reset before
the next round. Sign in to save your sessions, build your own flows and see
how your focus is going over time.

We built it as our final group project at
[Dev Academy Aotearoa](https://devacademy.co.nz) in late 2026.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Choosing a theme and timer length on the Flowstate home screen" width="100%" />
</p>

| Focus                                                                                      | Breathing break                                                                                         | Mobile                                                                                 |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/focus.jpg" alt="A focus session timer over the Forest theme" /> | <img src="docs/screenshots/break.jpg" alt="The breathing guide during a break, over the Ocean theme" /> | <img src="docs/screenshots/mobile.jpg" alt="The home screen on a phone" width="220" /> |

## What it does

- **Four themes**: Lofi, Forest, Ocean and Dusk, each with its own artwork
  and colours that fill the whole screen.
- **Focus timer** with Quick, Classic and Deep presets, or your own lengths,
  and music that plays during focus and breaks.
- **Guided breathing** during breaks: inhale, hold, exhale and hold, four
  seconds each.
- **Flows**: save your favourite setups, including your own picture and
  music, and start them in one click.
- **History**: every session you finish, with a quick "How did that feel?"
  rating and an optional reflection.
- **Insights**: your focus streak, a weekly activity chart and your best
  rated flows and themes.
- **Try it without an account**: guests get the full timer; signing in
  (with Auth0) unlocks saving, flows and insights.
- Works on phones and desktops, with keyboard shortcuts for the timer.

## Built with

- **Client:** React, TypeScript, React Query, Vite
- **Server:** Node.js, Express, Knex, PostgreSQL (SQLite in development)
- **Services:** Auth0 for sign-in, Cloudflare R2 for uploaded pictures and
  music, Render for hosting
- **Testing:** Vitest and React Testing Library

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

---

# For developers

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
