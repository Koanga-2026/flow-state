// In production the server also sends the built app. Built files keep their
// content's hash in their name, so browsers may keep them; the page itself
// must always be checked, or a new deploy would not show.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const home = process.cwd()
const folder = mkdtempSync(join(tmpdir(), 'flowstate-dist-'))
let server: Parameters<typeof request>[0]

beforeAll(async () => {
  mkdirSync(join(folder, 'dist/assets'), { recursive: true })
  writeFileSync(join(folder, 'dist/index.html'), '<!doctype html>')
  writeFileSync(join(folder, 'dist/assets/index-Ab12Cd.js'), 'console')
  writeFileSync(join(folder, 'dist/favicon.svg'), '<svg/>')
  process.chdir(folder)
  vi.stubEnv('NODE_ENV', 'production')
  server = (await import('../../server/server')).default
})

afterAll(() => {
  process.chdir(home)
  rmSync(folder, { recursive: true })
  vi.unstubAllEnvs()
})

describe('the built app', () => {
  it('lets browsers keep built files for a year', async () => {
    const res = await request(server).get('/assets/index-Ab12Cd.js')

    expect(res.status).toBe(200)
    expect(res.headers['cache-control']).toBe(
      'public, max-age=31536000, immutable',
    )
  })

  it.each(['/', '/history', '/favicon.svg'])(
    'has browsers check %s every time',
    async (path) => {
      const res = await request(server).get(path)

      expect(res.status).toBe(200)
      expect(res.headers['cache-control']).toBe('public, max-age=0')
    },
  )

  it('still sends the page for a built file that no longer exists', async () => {
    const res = await request(server).get('/assets/index-Old99.js')

    expect(res.status).toBe(200)
    expect(res.text).toBe('<!doctype html>')
  })
})
