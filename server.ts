import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createServer as createViteServer } from 'vite'
import { stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { extname } from 'node:path'

export function createSessionApi(databasePath: string) {
  const db = new DatabaseSync(databasePath)
  db.exec(`CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY, focus_minutes REAL NOT NULL, break_minutes REAL NOT NULL,
    theme TEXT NOT NULL DEFAULT 'forest', audio_url TEXT, image_url TEXT,
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    ended_at TEXT, intervals_completed INTEGER NOT NULL DEFAULT 0,
    total_focus_seconds INTEGER NOT NULL DEFAULT 0)`)

  function respond(response: ServerResponse, status: number, data?: unknown) {
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(data === undefined ? undefined : JSON.stringify(data))
  }

  async function readBody(
    request: IncomingMessage,
  ): Promise<Record<string, unknown>> {
    let body = ''
    for await (const chunk of request) {
      body += chunk
      if (Buffer.byteLength(body) > 8192) throw new Error('Request too large')
    }
    const data: unknown = JSON.parse(body)
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw new Error('Expected an object')
    return data as Record<string, unknown>
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const path = new URL(request.url || '/', 'http://localhost').pathname
    const match = /^\/api\/v1\/sessions(?:\/(\d+))?$/.exec(path)
    if (!match) return respond(response, 404, { error: 'Not found' })
    const id = match[1] ? Number(match[1]) : null
    const getSession = () =>
      db.prepare('SELECT * FROM sessions WHERE id = ?').get(id)
    try {
      if (request.method === 'GET') {
        if (id === null)
          return respond(
            response,
            200,
            db.prepare('SELECT * FROM sessions ORDER BY id DESC').all(),
          )
        const row = getSession()
        return respond(
          response,
          row ? 200 : 404,
          row || { error: 'Session not found' },
        )
      }
      if (request.method === 'POST' && id === null) {
        const data = await readBody(request)
        const focus = data.focus_minutes
        const rest = data.break_minutes
        const theme = data.theme ?? 'forest'
        if (
          typeof focus !== 'number' ||
          !(focus > 0 && focus <= 180) ||
          typeof rest !== 'number' ||
          !(rest > 0 && rest <= 60) ||
          typeof theme !== 'string' ||
          !['forest', 'ocean', 'dusk'].includes(theme)
        ) {
          return respond(response, 400, {
            error: 'Provide valid focus and break lengths and theme',
          })
        }
        const result = db
          .prepare(
            'INSERT INTO sessions (focus_minutes, break_minutes, theme) VALUES (?, ?, ?)',
          )
          .run(focus, rest, theme)
        return respond(
          response,
          201,
          db
            .prepare('SELECT * FROM sessions WHERE id = ?')
            .get(result.lastInsertRowid),
        )
      }
      if (request.method === 'PATCH' && id !== null) {
        const data = await readBody(request)
        const fields = [
          'intervals_completed',
          'total_focus_seconds',
          'ended_at',
        ].filter((field) => field in data)
        if (!fields.length)
          return respond(response, 400, { error: 'Invalid session update' })
        for (const field of fields) {
          const value = data[field]
          const valid =
            field === 'ended_at'
              ? value === null || typeof value === 'string'
              : typeof value === 'number' &&
                Number.isInteger(value) &&
                value >= 0
          if (!valid)
            return respond(response, 400, { error: 'Invalid session update' })
        }
        const values = fields.map(
          (field) => data[field] as string | number | null,
        )
        const result = db
          .prepare(
            `UPDATE sessions SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`,
          )
          .run(...values, id)
        return respond(
          response,
          result.changes ? 200 : 404,
          result.changes ? getSession() : { error: 'Session not found' },
        )
      }
      if (request.method === 'DELETE' && id !== null) {
        const result = db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
        return respond(
          response,
          result.changes ? 204 : 404,
          result.changes ? undefined : { error: 'Session not found' },
        )
      }
      respond(response, 405, { error: 'Method not allowed' })
    } catch (error) {
      if (
        error instanceof SyntaxError ||
        (error instanceof Error &&
          ['Expected an object', 'Request too large'].includes(error.message))
      ) {
        respond(response, 400, { error: 'Invalid request body' })
      } else {
        console.error(error)
        respond(response, 500, { error: 'Could not save your session' })
      }
    }
  }
  return { handle, close: () => db.close() }
}

async function serveStatic(request: IncomingMessage, response: ServerResponse) {
  const root = resolve('dist')
  try {
    const pathname = decodeURIComponent(
      new URL(request.url || '/', 'http://localhost').pathname,
    )
    const filename = resolve(
      root,
      '.' + (pathname === '/' ? '/index.html' : pathname),
    )
    if (!filename.startsWith(root + '/')) {
      response.writeHead(403)
      response.end()
      return
    }
    const info = await stat(filename)
    if (!info.isFile()) {
      response.writeHead(404)
      response.end()
      return
    }
    const types: Record<string, string> = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.svg': 'image/svg+xml',
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
    }
    const headers: Record<string, string | number> = {
      'Content-Type': types[extname(filename)] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Content-Length': info.size,
    }
    let start = 0
    let end = info.size - 1
    if (request.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range)
      if (range && (range[1] || range[2])) {
        start = range[1]
          ? Number(range[1])
          : Math.max(0, info.size - Number(range[2]))
        end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end
      } else start = info.size
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start > end ||
        start >= info.size
      ) {
        response.writeHead(416, { 'Content-Range': `bytes */${info.size}` })
        response.end()
        return
      }
      headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`
      headers['Content-Length'] = end - start + 1
    }
    response.writeHead(request.headers.range ? 206 : 200, headers)
    if (request.method === 'HEAD') {
      response.end()
      return
    }
    const stream = createReadStream(filename, { start, end })
    stream.on('error', () => response.destroy())
    response.on('close', () => stream.destroy())
    stream.pipe(response)
  } catch {
    response.writeHead(404)
    response.end('Not found')
  }
}

async function start() {
  const api = createSessionApi(
    process.env.FLOWSTATE_DB || resolve('sessions.sqlite3'),
  )
  const production = process.env.NODE_ENV === 'production'
  let frontend: Awaited<ReturnType<typeof createViteServer>> | null = null
  const server = createServer((request, response) => {
    if (request.url?.startsWith('/api/')) void api.handle(request, response)
    else if (frontend) frontend.middlewares(request, response)
    else if (production) void serveStatic(request, response)
    else {
      response.writeHead(503)
      response.end('Starting Flowstate…')
    }
  })
  let port = Number(process.env.PORT || 5173)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    api.close()
    throw new Error('PORT must be a whole number between 1 and 65535.')
  }
  async function listen(candidate: number): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const failed = (error: NodeJS.ErrnoException) => {
        server.off('listening', ready)
        reject(error)
      }
      const ready = () => {
        server.off('error', failed)
        resolve()
      }
      server.once('error', failed)
      server.once('listening', ready)
      server.listen(candidate, '127.0.0.1')
    })
  }
  try {
    for (;;) {
      try {
        await listen(port)
        break
      } catch (error) {
        if (
          !production &&
          !process.env.PORT &&
          (error as NodeJS.ErrnoException).code === 'EADDRINUSE' &&
          port < 65535
        ) {
          console.log('Port ' + port + ' is in use. Trying ' + (port + 1) + '…')
          port++
        } else throw error
      }
    }
    if (!production)
      frontend = await createViteServer({
        server: { middlewareMode: true, hmr: { server } },
        appType: 'spa',
      })
    console.log('Flowstate running at http://localhost:' + port)
  } catch (error) {
    server.close()
    await frontend?.close()
    api.close()
    throw error
  }
  async function shutdown() {
    await frontend?.close()
    server.close(() => api.close())
  }
  process.once('SIGINT', () => void shutdown())
  process.once('SIGTERM', () => void shutdown())
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  void start().catch((error: NodeJS.ErrnoException) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? 'That port is already in use. Stop the other server or set a different PORT.'
        : error.message,
    )
    process.exitCode = 1
  })
