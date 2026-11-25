import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createSessionApi } from '../server.ts'

test('session API validates, saves, lists and deletes SQLite records', async () => {
  const api = createSessionApi(':memory:')
  async function request(method: string, path = '', body?: unknown) {
    const input = Readable.from(
      body === undefined ? [] : [JSON.stringify(body)],
    )
    Object.assign(input, { method, url: `/api/v1/sessions${path}` })
    let status = 0
    let data: any
    const output = {
      writeHead(code: number) {
        status = code
      },
      end(body?: string) {
        data = body ? JSON.parse(body) : undefined
      },
    }
    await api.handle(
      input as IncomingMessage,
      output as unknown as ServerResponse,
    )
    return { status, data }
  }
  try {
    assert.equal(
      (await request('POST', '', { focus_minutes: -1, break_minutes: 5 }))
        .status,
      400,
    )
    const created = await request('POST', '', {
      focus_minutes: 25,
      break_minutes: 5,
      theme: 'ocean',
    })
    assert.equal(created.status, 201)
    assert.equal(created.data.theme, 'ocean')
    const path = `/${created.data.id}`
    assert.equal((await request('GET')).data.length, 1)
    assert.equal((await request('GET', path)).data.id, created.data.id)
    assert.equal(
      (await request('PATCH', path, { total_focus_seconds: -1 })).status,
      400,
    )
    const saved = await request('PATCH', path, {
      total_focus_seconds: 1500,
      intervals_completed: 1,
      ended_at: new Date().toISOString(),
    })
    assert.equal(saved.data.total_focus_seconds, 1500)
    assert.equal(saved.data.intervals_completed, 1)
    assert.ok(saved.data.ended_at)
    assert.equal((await request('DELETE', path)).status, 204)
    assert.equal((await request('GET', path)).status, 404)
    assert.equal((await request('GET')).data.length, 0)
  } finally {
    api.close()
  }
})
