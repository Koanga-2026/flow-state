# FlowState: shared guide for AI agents

Each team member keeps an identical copy of this file in their own local
`flow-state` folder, and every AI tool the team uses (Claude Code, Codex and
others) follows it. Its purpose is for all of our agents to work the same
way.

How to use it:

1. Read this file before working in the repo. If anything in your tool's own
   notes conflicts with it, this file wins, unless the person you're working
   with tells you otherwise right now.
2. Don't add task logs or personal notes here. Put them in your own private
   file (for example `CLAUDE.local.md`). This file only changes when the team
   agrees, and then everyone pastes the new version so the copies stay the
   same.
3. Never write secrets, tokens, `.env` values or personal emails in this file.
4. Facts in "Current state" can go out of date. Check them against the code
   before relying on them.

## Team and project

- FlowState is a calm focus timer with a breathing guide for breaks, a session
  history and insights. It's a Dev Academy team project.
- Each team member works on their own machine. Don't guess who you're working
  with from file paths. If it matters, ask.
- Goal for the showcase: small, finished, deployed, and feels great. Confirm
  the showcase date before planning around it.
- Stack: React 18, TypeScript, React Query, Vite, Express 5, Knex, Vitest and
  Testing Library. SQLite for dev and tests, Postgres in production. Node 24.
- Client runs on `localhost:5173`, API on `localhost:3000`. `Cannot GET /` at
  the API root in dev is expected.
- No router: `App.tsx` switches between home and timer. Insights are hidden
  during a session.

## Working with us

1. Explain in plain words with concrete examples (exact values, exact file
   contents). Say what you changed and how you checked it.
2. Do the work you were asked to do; don't ask again for approval that has
   already been given.
3. For product or design decisions, ask short numbered questions, each with a
   recommended answer. For dashboard setup (Auth0, Render, R2), give one step
   at a time.
4. Only commit, push, open PRs, delete branches or sync the deployment fork
   when the person asks. Never push to `main` or to the deployment fork
   without explicit permission.
5. Before a commit, show the file list and the commit message.
6. Never type passwords into the Auth0 login page; we test real sign-in
   ourselves.
7. Don't overwrite unsaved editor changes or other people's uncommitted work.
8. If someone touches the same file as a teammate, flag it.

## Before you start

1. Read this file, check `git status`, and verify facts against the actual
   files and running app.
2. Run `nvm use` (Node 24) before any npm command. Node 26 can't build
   `better-sqlite3`, and a failed install breaks `node_modules`.
3. For feature work, `git fetch` and compare the files you'll touch with
   teammates' branches, to avoid collisions.
4. Branches: `dev` is the team branch and `main` is for releases. Feature work
   gets its own branch and a PR into `dev`.
5. Areas that collide often:
   - Auth: `Header`, `main.tsx`, `Authenticated.tsx`, dependencies, tokens,
     session ownership.
   - Animation: `SessionTimer`, `Landscape`, `main.css`.
   - Audio: coordinate `client/lib/audio.ts` changes with the planned ambient
     mixer work.
   - Prefer a separate CSS file for new feature styles.
6. Don't leave a dev server running on port 5173. The next one starts on 5174,
   and Auth0 login only works on 5173.

## Code conventions

If `CONVENTIONS.md` is in the repo root (it may be kept local and gitignored),
it's the full reference. The short version:

1. Readable, focused functions. Follow nearby patterns. No dead code,
   commented-out code or debug `console.log`.
2. Function components, one per file, typed and destructured props, stable
   keys. Data fetching goes in React Query hooks (one hook per query or
   mutation) with explicit loading and error states. Invalidate the related
   queries after a mutation.
3. No `any`: narrow `unknown`. Shared types go in `models/`. Type exported
   functions.
4. Naming: camelCase for values, PascalCase for types and components,
   UPPER_SNAKE_CASE for constants, snake_case for database names, kebab-case
   for CSS. Booleans start with `is`, `has`, `can` or `should`. Handlers are
   `handleX`, and props that take handlers are `onX`.
5. Keep the repo's current layout: camelCase hook filenames, relative imports,
   tests in `tests/` mirroring the source path. Don't rename or reorganise
   things to match course examples without a team decision.
6. Every source file starts with a short pseudocode header saying what it
   does. Other comments explain why, not what.
7. Prettier formatting: single quotes, no semicolons, trailing commas, about
   80 columns. Run it and ESLint on changed files.
8. Pin exact dependency versions (no `^`).
9. Client env vars need the `VITE_` prefix, a type in `client/vite-env.d.ts`
   and a line in `.env.example`.
10. API: REST routes under `/api/v1`, correct status codes (201 for create,
    204 with no body), error handling in every route, database queries in
    `server/db`. Keep existing contracts (for example PATCH stays PATCH).

## Testing and checks

1. Test meaningful behaviour as you go. Never delete existing tests to make
   things pass. Report real pass and fail counts.
2. Before calling work done, run `npm run typecheck`, `npm test` and
   `npm run lint`, plus `npm run build` when it's relevant.
3. Match existing tests: jsdom with `describe`/`it`/`expect` for components,
   and the shared helpers in `tests/helpers`.
4. For bug fixes, show the new test fails without the fix when practical.
5. Date logic: use local `Date` constructors and test in Pacific/Auckland,
   America/Los_Angeles and UTC. Clock-driven components take a testable `now`.
6. Be clear about what was checked by tests and what was checked by actually
   using the app (or listening to audio). Don't claim the second if you only
   did the first.
7. Back up `dev.sqlite3` before adding sample data and restore it afterwards.
   Seeds reset data.

## Git, commits and PRs

1. Conventional commits: `type(scope): description`, lower case, imperative,
   no full stop, about 50 characters. Types: `feat`, `fix`, `docs`, `style`,
   `refactor`, `test`, `chore` (plus `build`, `ci`, `perf`, `revert`). If the
   description needs "and", split the commit.
2. Add a short body explaining why when it helps.
3. PR descriptions cover what, why, how it fits with other work, and how to
   test it.
4. Attribute work truthfully. Don't add another tool's "generated by" or
   co-author lines.
5. The repo's git editor may be VS Code (`code --wait`). Merges then open a
   `MERGE_MSG` tab that has to be saved and closed.

## Product and design

1. Calm, spacious, warm and polished. A session should start in one or two
   clicks.
2. Fonts: DM Sans for body text, Manrope for headings and numbers. Theme accent
   colours for highlights. Small text needs at least 4.5:1 contrast.
3. Motion is subtle and slow (about 0.7s) and respects reduced-motion
   settings. Copy is gentle, with minimal clutter.
4. Approved UI: "Flowstate." heading in bold logo styling, no top-left brand,
   no footer copy. "Past flows" shows the last five completed sessions.
5. Breathing guide: four seconds per side of the square (a 16-second cycle),
   with natural-speed breath sounds followed by silence. Stretching the audio
   made it sound robotic.

## Auth and deployment

1. Guests get the basic timer. Insights and custom themes need login.
2. Deployment is on Render, built from the deployment fork's `dev` with
   Auto-Deploy. After an approved merge into team `dev`, the fork owner uses
   Sync fork → Update branch to redeploy. Check the current setup before relying on this.
3. Render build: `npm ci --include=dev && npm run build`. Start:
   `npm run knex migrate:latest && npm start`.
4. The Render service and its Postgres must be in the same region. Use the
   internal database URL on Render.
5. Knex may not load `.env` by itself. Confirm which database you're pointing
   at before running migrations.
6. Before deploying auth: add the live URL to Auth0's callback, logout and web
   origin settings, and set the three `VITE_AUTH0_…` variables in Render
   before the build.
7. Break music is hosted in the R2 bucket `flowstate-media`.
   `VITE_BREAK_TRACK_URL` is baked in at build time, so changing it needs a
   rebuild. Ask the team for the URL. Focus music is generated in the
   browser (`client/lib/focusMusic.ts`), so it has no file.

## Current state (check before relying on it)

- Merged into `dev`: auth step 1 (sign in/out, refresh tokens, PR #7),
  insights (PR #4), UX changes (PR #9).
- Insights show everyone's sessions until `user_id` lands.
- Next auth steps: tokens in `client/apis/sessions.ts`, `server/auth0.ts` with
  `checkJwt` on all routes, `user_id` migration, filtering queries by user,
  mocking `checkJwt` in route tests, and a guest path in `useActiveSession`
  (no API calls when signed out).
- Guided breathing audio (recorded breath cues) is in progress on one
  machine and isn't on `dev` yet. If the sound fails, check the asset
  requests, decode errors and AudioContext state.
- Planned: ambient brown noise and rain with volume sliders.
- Later, after auth: R2 presigned music uploads and Cloudinary signed images.
- Open questions: should guest sessions be saved (recommended: no)? Locked
  teasers for guests? Who merges `dev` → `main`? The mobile "time.Set your
  pace" text issue needs rechecking.

## Changes to this file

- 2026-11-27: Merged the three agents' notes into one file.
- 2026-11-27: Trimmed to shared team rules. Removed a session log,
  machine-specific paths and course examples, and moved per-task logging to
  personal files.
- 2026-11-27: Removed names and personal descriptions so the guide applies to
  everyone equally.

## Private task log — 2026-11-30

- Applied the simplified home screen and reference-inspired focus dial from the existing stash to active branch `UX2`, preserving Lofi, Forest, Ocean, Dusk and the branch's breathing and ambience features. Updated two App test selectors to match the new label. Left the stash intact.
- Production build, lint, whitespace check and all 233 tests across 32 files passed. Existing jsdom canvas and mock ambience warnings did not fail tests. Live visual verification remains outstanding. Changes are local and uncommitted.
- On UX2, made the timer ring interpolate fractional progress every 250 ms, snap to the paused value, and reset by phase. Made the circular face translucent while retaining full-opacity text and ring. Prettier, build, lint, all 9 timer tests and whitespace check passed. Browser appearance and animation remain visually unverified.

- 2026-11-30: Redesigned the app on UX2 using the supplied screenshots as inspiration. Added a responsive home and activity layout, visible theme cards, immersive session artwork, and updated focus, break and ready controls. Kept all four themes, their animation and audio pathways, and the smooth translucent timer. Generated original Lofi, Forest, Ocean and Dusk art and exported four verified WebP files under public/images. All 233 tests passed. Build, lint and whitespace checks passed, the build contained all four WebPs, and the local preview served the home page and all four images with HTTP 200. The browser access host was unavailable for visual QA. No commit, push or deployment.

- 2026-11-30: On UX2, replaced all four 768×512 theme backdrops with checked 1536×1024 WebPs from individual ImageGen renders. Removed the animated mountains, video and nature canvas from the app's background rendering. Active focus, break and ready screens now render only the selected still and static shading. Timer animation, breathing and audio paths were preserved. All 233 tests, lint, build and whitespace checks passed. The production build and local preview both returned byte-identical copies of all four new images. The image files were visually checked; live browser layout was not checked. No commit or push.

- 2026-11-30: On UX2, integrated a circular breathing guide into the existing break clock, with the remaining break time in the center and a dot making one quarter turn per four-second cue. Retained the recorded cadence, paused behavior, reduced-motion handling and final countdown. Added a placement assertion to the timer test. All 14 timer and audio-hook tests, build, lint and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, added a dimmed, blurred copy of the selected theme image behind the theme-picker tiles. The backdrop follows the selection, and the tiles and labels stay sharp. Build, lint, whitespace check, and all 7 setup tests passed. Browser visuals were not checked.

- 2026-11-30: On UX2, moved the blurred, dimmed selected theme artwork from the picker to a fixed full-page backdrop on the home/setup screen. Reused the session artwork component and retained sharp session artwork and picker thumbnails. Build, lint, whitespace check and all 12 landscape/setup tests passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the Sound on/off header control and its unused toggle API. Session audio still starts through existing session actions and can retry on the next relevant click after playback errors. Updated headers, playback messages and test expectations. All 20 relevant tests, build, lint and whitespace checks passed. Live audio was not checked.

- 2026-11-30: On UX2, removed the countdown and pause messages underneath the central timer and moved the breathing cue above the digits. Updated the timer test for the cleaner countdown. All 9 timer tests, build, lint and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, changed the focus timer caption from the numbered interval label to lowercase “flow”. Updated phase-copy and timer assertions. All 14 relevant tests and the whitespace check passed.

- 2026-11-30: On UX2, updated the focus timer caption to “Flow 01”, “Flow 02”, and so on, using the current focus interval number. Verified first and second interval labels, paused copy and existing break copy in 14 passing tests. Whitespace check passed.

- 2026-11-30: On UX2, changed the breathing dot to complete one rotation during each four-second inhale and stay still during hold and exhale cues. Used cumulative rotations to avoid rewinding at cycle boundaries. All 14 timer/audio-hook tests, typecheck, and whitespace checks passed. Browser animation was not checked.

- 2026-11-30: On UX2, made the breathing dot rotate continuously through inhale, holds, and exhale at one full turn per four seconds. The cue and audio cadence still uses the same 16-second cycle, and pausing freezes rotation. All 22 timer/audio tests, typecheck and whitespace checks passed. Browser animation was not checked.

- 2026-11-30: On UX2, added a 75-degree fading theme-accent glow behind the rotating breathing dot. The tail shares the dot's motion, pause and reduced-motion behavior. Prettier, production build, all 9 timer tests and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: Searched for a meditation audio cue that matches Flowstate's four-second breathing steps. Verified Freesound sound 689566 by mttvn is a synthetic 4-4-4-4 guide published under CC0. Found a roughly four-second nasal exhale on Pixabay as a natural-breath alternative. No download, listening verification, or app changes for this search request.

- 2026-11-30: On UX2, fixed the brief backward step possible when resuming the breathing guide by using the same timestamp for the new deadline and the displayed clock. The dot and tail continue clockwise through all cues. All 36 relevant tests, lint, build and whitespace checks passed. Browser animation was not checked.

- 2026-11-30: On UX2, reversed the breathing dot to match the countdown ring's counterclockwise movement and mirrored the glow so it trails behind. The rate remains one turn per four seconds. All 9 timer tests, build and whitespace checks passed. Browser animation was not checked.

- 2026-11-30: On UX2, replaced the orbiting breathing dot and tail with a soft accent-colored circle behind the timer. It expands from 20% to the inside of the progress ring during inhale, holds at each end, and contracts during exhale. Checked the sizes through a full cycle in the timer test. Build, lint, all 14 relevant tests and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, added inner and outer theme-colored glow to the breathing fill and eased its expansion and contraction at each hold boundary. Verified the eased scale in the timer test. All 9 timer tests, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, moved the break timer above the ring while guided breathing is shown and centered the breathing cue inside the ring. All 9 timer tests, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, reverted the last layout change, putting the timer back in the center of the ring with the breathing cue above it. Kept the glowing, eased animation. All 9 timer tests and whitespace checks passed.

- 2026-11-30: On UX2, reduced the breathing pulse from a 20–100% size range to 88–100% while keeping its cadence, easing and glow. Updated scale assertions. All 9 timer tests and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, undid the smaller pulse at the user's request and restored the 20–100% size range and matching test expectations. All 9 timer tests and whitespace checks passed.

- 2026-11-30: On UX2, removed the intro description, setup heading and “YOUR RHYTHM” eyebrow from the home screen, and cleaned up their styles. All 14 relevant tests, Prettier, production build and whitespace checks passed.

- 2026-11-30: On UX2, split session setup, Past flows and “How your focus is flowing.” into separate views using URL hashes and Session, History and Insights links. History and streak links open Insights, active sessions take precedence, and Insights displays loading/error text on direct visits. Updated the app navigation test. All 31 relevant tests, lint, production build and whitespace checks passed. Live browser visuals were not checked.

- 2026-11-30: On UX2, moved themes to the top of the setup panel, exposed all preset buttons beneath them, and placed the editable durations and their limits below the presets. Removed the preset disclosure and its styles. All 17 app/setup tests, build, lint and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the visible focus and break duration-limit note and its styles. Input validation still enforces the existing limits. All 7 setup tests and whitespace checks passed.

- 2026-11-30: On UX2, removed default borders from the setup panel, theme buttons, preset buttons, time fields and preview label. Used tinted backgrounds to distinguish selected controls and retained keyboard focus outlines. Added corner fade masks to the main theme preview and its thumbnails. All 7 setup tests, build, Prettier and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, added a left/right fade across the outer 14% of the large theme preview so the artwork blends into the page backdrop. Retained the corner fade and kept the overlay text crisp. Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, extended the large theme preview fade to the outer 14% at the top and bottom, so it now blends into the backdrop on all sides. Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the setup form's panel background so the page backdrop shows through around its controls. Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, enlarged the main theme preview using a wider desktop column, a 500px desktop minimum height, and a 320–460px responsive height in the stacked layout. Prettier, production build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, restored the main theme preview's previous desktop width while retaining the taller desktop and mobile sizing. Prettier, production build and whitespace checks passed.

- 2026-11-30: On UX2, centered the Flowstate wordmark in the shared header and replaced its large preview heading with the selected theme name. Kept the streak link and removed the duplicate theme label. The wordmark centers independently of navigation and account controls, and those controls move to a second row on narrow screens. All 24 relevant tests, lint, build, and whitespace checks passed. Browser layout was not visually checked.

- 2026-11-30: On UX2, resized the centered Flowstate wordmark to 14px to match the header buttons and links. Prettier, build and whitespace checks passed.

- 2026-11-30: On UX2, increased the centered Flowstate wordmark from 14px to 16px. Verified the CSS value and whitespace.

- 2026-11-30: On UX2, increased the centered Flowstate wordmark from 16px to 18px. Verified the CSS value and whitespace.

- 2026-11-30: On UX2, removed the duplicate “days in a row” link from the theme preview. The existing Insights streak tile is the sole streak display. Updated the preview test and removed unused styles and query usage. All 16 relevant tests, lint, build and whitespace checks passed.

- 2026-11-30: On UX2, enlarged the main theme preview vertically while preserving its current width. Desktop minimum height is 590px and the stacked layout uses 360–520px responsive sizing. Prettier, production build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, adjusted the theme preview and timer ring to respond to viewport height, tightened stacked setup spacing, and reduced header and break-ready spacing on shorter screens. Content can still scroll on very short screens. All 16 setup/timer tests, Prettier, build and whitespace checks passed. Responsive rendering was not visually checked in a browser.

- 2026-11-30: On UX2, enlarged the nav header and links. Standard header minimum height is 96px, links use 16px text and 44px minimum tap height, and mobile gaps stay compact. Adjusted preview viewport allowances accordingly. Prettier, production build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the trailing period from the centered Flowstate wordmark and updated its app assertion. All 15 app/header tests and whitespace checks passed.

- 2026-11-30: On UX2, grouped presets and focus time in a collapsed native disclosure, with current focus minutes visible in its summary. Themes and break time remain outside the disclosure. Invalid focus input reopens the menu on submit. All 17 setup/app tests, lint, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, moved Break time into the same disclosure as presets and focus time. The closed “Presets and timing” menu shows both durations, and the expanded inputs sit side by side. All 7 setup tests, production build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, visually hid the Focus time label and the Presets and Theme legends while keeping accessible names. Renamed the disclosure to “Timing” and kept both inputs aligned. All 17 app/setup tests, build, lint and whitespace checks passed.

- 2026-11-30: On UX2, restored the visible Focus time label inside Timing and removed the now-unused hidden-label prop. Presets and Theme legends remain visually hidden. All 7 setup tests and whitespace checks passed.

- 2026-11-30: On UX2, renamed the dropdown from “Timing” to “Timer settings.” Updated test selectors. All 7 setup tests and whitespace checks passed.

- 2026-11-30: On UX2, enlarged the theme picker into a two-by-two grid with 78–136px artwork and 16px labels, and enlarged Begin focus to a 68px minimum height with 19px text. Adjusted the stacked preview's height allowance. All 7 setup tests, Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the visible title overlay from the large theme preview. Kept its heading available to assistive technology and left the theme tile labels visible. All 11 relevant tests, build and whitespace checks passed.

- 2026-11-30: On UX2, centered the Begin focus label on both axes. Prettier, production build and whitespace checks passed.

- 2026-11-30: On UX2, hid the large theme preview artwork and its layout box at the existing 850px stacked breakpoint. Kept the accessible heading, theme selection tiles, and page backdrop. Prettier, build and whitespace checks passed.

- 2026-11-30: On UX2, moved Session, History and Insights into a fixed bottom bar at the existing 850px mobile breakpoint. Added active-page highlighting, safe-area padding and content/toast clearance. Desktop links remain in the header and the navigation stays hidden during active sessions. All 15 app/header tests, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, softened the large preview with a 2px blur and extended all edge fades from 14% to 22%, with a broader corner fade. Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, removed the whole-image preview blur and added a masked edge-only blur. The center retains its original detail and the existing edge fades remain. Prettier, build and whitespace checks passed. Browser visuals were not checked.

- 2026-11-30: On UX2, pulled back the large desktop preview crop to 94% of its previous cover size using the 3:2 image ratio and preview dimensions. Kept the edge-only blur and fade. Formatted the stylesheet and verified the production build and whitespace check. Browser visuals were not checked.

- 2026-11-30: On the active historyandinsights branch, applied the Session layout to History and Insights using a shared WorkspacePage. All three share the selected theme's faded preview on desktop and the same preview-free stacked mobile layout. Removed the opaque outer activity panels and matched their inner cards to the setup surfaces. Updated the app navigation test to verify the shared preview on both pages. All 31 relevant tests, lint, build and whitespace checks passed. Browser visuals were not checked. Changes are local and uncommitted.

- 2026-11-30: On historyandinsights, undid the shared Session layout at the user's request and restored the previous History and Insights panels. Verified both working tree and index match the existing branch state. No tests rerun because the exact previous code was restored.

- 2026-11-30: On historyandinsights, removed the outer border and background around Past flows. Individual session rows and the Insights panel retain their previous styling. Prettier, production build and whitespace checks passed. Browser visuals were not checked.
