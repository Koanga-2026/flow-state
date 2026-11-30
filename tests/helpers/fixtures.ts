import type { Session } from '../../models/session'

export function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 1,
    user_id: 'auth0|alice',
    flow_id: null,
    rating: null,
    focus_minutes: 25,
    break_minutes: 5,
    theme: 'forest',
    image_url: null,
    audio_url: null,
    intervals_completed: 2,
    total_focus_seconds: 3000,
    started_at: '2026-11-20T09:00:00.000Z',
    ended_at: '2026-11-20T10:00:00.000Z',
    created_at: '2026-11-20T09:00:00.000Z',
    ...overrides,
  }
}
