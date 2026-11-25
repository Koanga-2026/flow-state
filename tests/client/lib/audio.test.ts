import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import { SessionAudio } from '../../../client/lib/audio'

const FOCUS_URL = 'https://media.example.test/focus-lofi.m4a'
const BREAK_URL = 'https://media.example.test/break-meditation.mp3'

beforeEach(() => {
  vi.stubEnv('VITE_FOCUS_TRACK_URL', FOCUS_URL)
  vi.stubEnv('VITE_BREAK_TRACK_URL', BREAK_URL)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

test('music starts immediately, reuses an authorised player, and resumes without restarting', async () => {
  const players: FakeAudio[] = []
  class FakeAudio {
    src = ''
    loop = false
    preload = ''
    volume = 1
    paused = true
    currentTime = 0
    calls = 0
    constructor() {
      players.push(this)
    }
    async play() {
      this.calls++
      this.paused = false
    }
    pause() {
      this.paused = true
    }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Audio')
  Object.defineProperty(globalThis, 'Audio', {
    configurable: true,
    value: FakeAudio,
  })
  try {
    const audio = new SessionAudio()
    const started = audio.playFocus()
    assert.equal(
      players[0].calls,
      1,
      'play is called synchronously within the click',
    )
    await started
    assert.equal(players[0].src, FOCUS_URL)
    players[0].currentTime = 42
    await audio.playFocus()
    assert.equal(
      players[0].calls,
      1,
      'React updates do not interrupt active playback',
    )
    audio.stop()
    assert.equal(players[0].paused, true)
    await audio.playFocus()
    assert.equal(players[0].currentTime, 42)
    await audio.playBreak()
    assert.equal(
      players.length,
      1,
      'breaks reuse the player enabled by the user gesture',
    )
    assert.equal(players[0].src, BREAK_URL)
    assert.equal(players[0].loop, true)
    audio.resetTracks()
    assert.equal(players[0].currentTime, 0)
    assert.equal(players[0].paused, true)
  } finally {
    if (original) Object.defineProperty(globalThis, 'Audio', original)
    else Reflect.deleteProperty(globalThis, 'Audio')
  }
})

test('a cancelled play request is ignored, other errors are passed on', async () => {
  const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
  let failure: Error = abort
  class FailingAudio {
    src = ''
    paused = true
    async play() {
      throw failure
    }
    pause() {}
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Audio')
  Object.defineProperty(globalThis, 'Audio', {
    configurable: true,
    value: FailingAudio,
  })
  try {
    const audio = new SessionAudio()
    await audio.playFocus()
    failure = new Error('NotAllowedError')
    await assert.rejects(audio.playBreak(), /NotAllowedError/)
  } finally {
    if (original) Object.defineProperty(globalThis, 'Audio', original)
    else Reflect.deleteProperty(globalThis, 'Audio')
  }
})

test('music stays silent when no track URL is set', async () => {
  vi.stubEnv('VITE_FOCUS_TRACK_URL', '')
  const audio = new SessionAudio()
  await audio.playFocus()
  assert.equal(audio['player'], undefined, 'no player is created')
})

test('chime does nothing when the browser has no Web Audio', () => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {},
  })
  try {
    assert.doesNotThrow(() => new SessionAudio().chime())
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
  }
})
