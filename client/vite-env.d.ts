/// <reference types="vite/client" />

// Env vars the client reads. Vite puts them into the bundle at build time.
interface ImportMetaEnv {
  readonly VITE_AUTH0_DOMAIN: string
  readonly VITE_AUTH0_CLIENT_ID: string
  readonly VITE_AUTH0_AUDIENCE: string
  readonly VITE_FOCUS_TRACK_URL?: string
  readonly VITE_BREAK_TRACK_URL?: string
}
