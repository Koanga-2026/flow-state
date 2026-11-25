import { vi } from 'vitest'

type Reply = { status?: number; body?: unknown }
type Handler = (url: string, init: RequestInit) => Reply | undefined

// Replaces fetch with a fake server. Each call goes to `handler`, which
// returns the status and JSON body to reply with.
export function mockFetch(handler: Handler) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const reply = handler(url, init) ?? { status: 404, body: {} }
    const status = reply.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(reply.body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// The parsed JSON body of a recorded fetch call
export function bodyOf(init: RequestInit | undefined): unknown {
  return init?.body ? JSON.parse(init.body as string) : undefined
}
