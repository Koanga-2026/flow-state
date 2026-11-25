import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SessionAudio } from '../src/audio.ts'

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
    assert.equal(players[0].src, '/audio/break-meditation.mp3')
    assert.equal(players[0].loop, true)
    audio.resetTracks()
    assert.equal(players[0].currentTime, 0)
    assert.equal(players[0].paused, true)
  } finally {
    if (original) Object.defineProperty(globalThis, 'Audio', original)
    else Reflect.deleteProperty(globalThis, 'Audio')
  }
})
