/// <reference types="vite/client" />

// Env vars the client reads. Vite puts them into the bundle at build time.
interface ImportMetaEnv {
  readonly VITE_FOCUS_TRACK_URL?: string
  readonly VITE_BREAK_TRACK_URL?: string
}
