import type { Session, SessionData, SessionUpdate } from '../../models/session'
import request from './request'

export { ApiError } from './request'

const rootUrl = '/api/v1/sessions'

// Each call takes an optional token: guests have none

export function getSessions(token?: string): Promise<Session[]> {
  return request<Session[]>(rootUrl, 'GET', undefined, token)
}

export function getSessionById(id: number, token?: string): Promise<Session> {
  return request<Session>(`${rootUrl}/${id}`, 'GET', undefined, token)
}

export function addSession(
  data: SessionData,
  token?: string,
): Promise<Session> {
  return request<Session>(rootUrl, 'POST', data, token)
}

export function updateSession(
  id: number,
  changes: SessionUpdate,
  token?: string,
): Promise<void> {
  return request<void>(`${rootUrl}/${id}`, 'PATCH', changes, token)
}

export function deleteSession(id: number, token?: string): Promise<void> {
  return request<void>(`${rootUrl}/${id}`, 'DELETE', undefined, token)
}
