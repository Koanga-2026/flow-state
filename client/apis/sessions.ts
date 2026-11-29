import type { Session, SessionData, SessionUpdate } from '../../models/session'

const rootUrl = '/api/v1/sessions'

// An error from the API that remembers the HTTP status (e.g. 404)
export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Pseudocode:
//   send the request with a JSON body (if any)
//   and the signed-in user's token (if any), so the server knows who it is
//   if the response is not OK -> read its { message } and throw an ApiError
//   if the response is 204 No Content -> return nothing
//   otherwise -> return the parsed JSON
async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${rootUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(
      error.message || 'Something went wrong. Please try again.',
      response.status,
    )
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

// Each call takes an optional token: guests have none

export function getSessions(token?: string): Promise<Session[]> {
  return request<Session[]>('', 'GET', undefined, token)
}

export function getSessionById(id: number, token?: string): Promise<Session> {
  return request<Session>(`/${id}`, 'GET', undefined, token)
}

export function addSession(
  data: SessionData,
  token?: string,
): Promise<Session> {
  return request<Session>('', 'POST', data, token)
}

export function updateSession(
  id: number,
  changes: SessionUpdate,
  token?: string,
): Promise<void> {
  return request<void>(`/${id}`, 'PATCH', changes, token)
}

export function deleteSession(id: number, token?: string): Promise<void> {
  return request<void>(`/${id}`, 'DELETE', undefined, token)
}
