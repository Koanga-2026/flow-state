import type { Flow } from '../../models/flow'
import type { Session } from '../../models/session'

export function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 1,
    user_id: 'auth0|alice',
    flow_id: null,
    flow_name: null,
    rating: null,
    reflection: null,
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

export function makeFlow(overrides: Partial<Flow> = {}): Flow {
  return {
    id: 1,
    user_id: 'auth0|alice',
    name: 'Morning writing',
    focus_minutes: 40,
    break_minutes: 8,
    theme: 'ocean',
    image_url: null,
    audio_url: null,
    visibility: 'private',
    created_at: '2026-11-24T09:00:00.000Z',
    updated_at: '2026-11-24T09:00:00.000Z',
    ...overrides,
  }
}
