// Pseudocode:
//   ApiError -> an error from the API that remembers the HTTP status
//   send, shared by every API file ->
//   send the body (if any), as it is,
//   and the signed-in user's token (if any), so the server knows who it is
//   if the response is not OK -> read its { message } and throw an ApiError
//   if the response is 204 No Content -> return nothing
//   otherwise -> return the parsed JSON
//   request -> the same, with a JSON body

// When the server gives no reason
export const UNKNOWN_ERROR = 'Something went wrong. Please try again.'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function send<T>(
  url: string,
  method: string,
  contentType: string,
  body?: BodyInit,
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': contentType }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(url, { method, headers, body })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(error.message || UNKNOWN_ERROR, response.status)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export default function request<T>(
  url: string,
  method = 'GET',
  body?: unknown,
  token?: string,
): Promise<T> {
  const json = body === undefined ? undefined : JSON.stringify(body)
  return send<T>(url, method, 'application/json', json, token)
}
