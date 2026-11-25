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
//   if the response is not OK -> read its { message } and throw an ApiError
//   if the response is 204 No Content -> return nothing
//   otherwise -> return the parsed JSON
async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${rootUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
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

export function getSessions(): Promise<Session[]> {
  return request<Session[]>('')
}

export function getSessionById(id: number): Promise<Session> {
  return request<Session>(`/${id}`)
}

export function addSession(data: SessionData): Promise<Session> {
  return request<Session>('', 'POST', data)
}

export function updateSession(
  id: number,
  changes: SessionUpdate,
): Promise<void> {
  return request<void>(`/${id}`, 'PATCH', changes)
}

export function deleteSession(id: number): Promise<void> {
  return request<void>(`/${id}`, 'DELETE')
}
