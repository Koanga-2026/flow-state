import type { ActiveSession } from '../../models/activeSession'
import type { Session, Theme } from '../../models/session'
import { focusSeconds } from '../lib/timer'

async function request<T>(
  path = '',
  method = 'GET',
  data?: unknown,
): Promise<T> {
  const response = await fetch(`/api/v1/sessions${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Could not save your session')
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const sessionsApi = {
  list: () => request<Session[]>(),
  get: (id: number) => request<Session>(`/${id}`),
  create: (focus: number, rest: number, theme: Theme) =>
    request<Session>('', 'POST', {
      focus_minutes: focus,
      break_minutes: rest,
      theme,
    }),
  save: (session: ActiveSession, finished = false) =>
    request<Session>(`/${session.id}`, 'PATCH', {
      intervals_completed: session.intervals,
      total_focus_seconds: focusSeconds(session),
      ...(finished ? { ended_at: new Date().toISOString() } : {}),
    }),
  remove: (id: number) => request<void>(`/${id}`, 'DELETE'),
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.'
}
