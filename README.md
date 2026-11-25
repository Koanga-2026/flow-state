# Flowstate

A focus and breathing-break app built with React, TypeScript, TSX, and Vite. The TypeScript Node server stores session history in SQLite. npm manages dependencies and scripts.

## Run

Requires Node.js 24 or later and npm.

```sh
npm install
npm run dev
```

Open the address printed in the terminal (normally http://localhost:5173). Development automatically tries the next port if it is occupied. To choose a specific port, use `PORT=5174 npm run dev`.

## Build and check

```sh
npm run typecheck
npm test
npm run build
npm start
```

`npm start` builds and serves the production app. The server listens on loopback for local use.

## Features

- Configurable focus and break intervals, countdown, progress ring, pause/resume
- End-of-interval chimes, lo-fi focus music, and meditation music for breaks
- Animated landscapes, guided breathing, continue-or-finish controls
- SQLite session history with expandable details and deletion
- Active-session recovery from browser storage
- Responsive layout, keyboard controls, reduced-motion support

## Source layout

- `src/App.tsx`: session lifecycle, recovery, and application state
- `src/components/`: setup form, session timer, and history
- `src/timer.ts`: timer calculations and recovery validation
- `src/audio.ts`: Web Audio ambience and chimes
- `src/api.ts` and `src/types.ts`: typed API client and shared frontend models
- `src/style.css`: appearance, themes, and responsive rules
- `server.ts`: TypeScript HTTP server and SQLite API
- `tests/`: TypeScript timer and API tests

The API uses `/api/v1/sessions` (GET/POST) and `/api/v1/sessions/:id` (GET/PATCH/DELETE). Existing `sessions.sqlite3` data and the `flowstate-active-v1` browser recovery format remain compatible. Set `FLOWSTATE_DB` to choose a different SQLite file. No authentication or deployment is configured. Google Fonts are optional; the interface falls back to system fonts offline.
