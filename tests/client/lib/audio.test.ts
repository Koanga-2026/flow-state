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

test('overlapping requests share playback and failed media reloads on retry', async () => {
  let finish!: () => void
  const player = {
    paused: true,
    error: null as null | { code: number },
    play: vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    ),
    load: vi.fn(),
  }
  vi.stubGlobal('Audio', function () {
    return player
  })
  try {
    const audio = new SessionAudio()
    const first = audio.playFocus()
    const second = audio.playFocus()
    assert.equal(first, second)
    assert.equal(player.play.mock.calls.length, 1)
    finish()
    await first
    player.error = { code: 4 }
    const retry = audio.playFocus()
    assert.equal(player.load.mock.calls.length, 1)
    assert.equal(player.play.mock.calls.length, 2)
    finish()
    await retry
  } finally {
    vi.unstubAllGlobals()
  }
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
    audio.setFocusTimeRemaining(30)
    assert.equal(players[0].volume, 0.5, 'normal volume before the fade')
    audio.setFocusTimeRemaining(20)
    assert.equal(players[0].volume, 0.5)
    audio.setFocusTimeRemaining(10)
    assert.equal(
      players[0].volume,
      0.25,
      'half volume halfway through the fade',
    )
    await audio.playFocus()
    assert.equal(
      players[0].volume,
      0.25,
      'repeated playback preserves the fade',
    )
    audio.setFocusTimeRemaining(0)
    assert.equal(players[0].volume, 0, 'focus reaches silence at its deadline')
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
    assert.equal(
      players[0].volume,
      0,
      'resume preserves the current fade level',
    )
    await audio.playBreak()
    assert.equal(players[0].volume, 0.5, 'break music starts at normal volume')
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
    await audio.playFocus()
    assert.equal(players[0].volume, 0.5, 'a new session restores normal volume')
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

test('brown noise plays during focus, even without music, and stops otherwise', async () => {
  vi.stubEnv('VITE_FOCUS_TRACK_URL', '')
  vi.stubEnv('VITE_BREAK_TRACK_URL', '')
  class FakeContext {
    resume = async () => {}
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { AudioContext: FakeContext },
  })
  const noise = { start: vi.fn(), stop: vi.fn(), setLevel: vi.fn() }
  try {
    const audio = new SessionAudio()
    audio['noise'] = noise as unknown as SessionAudio['noise']
    await audio.playFocus()
    assert.equal(noise.start.mock.calls.length, 1)
    assert.ok(noise.start.mock.calls[0][0] instanceof FakeContext)
    audio.setFocusTimeRemaining(10)
    assert.equal(noise.setLevel.mock.calls.at(-1)?.[0], 0.5, 'fades with music')
    await audio.playBreak()
    assert.equal(noise.stop.mock.calls.length, 1, 'breaks are quiet')
    audio.stop()
    assert.equal(noise.stop.mock.calls.length, 2, 'pause and sound off')
    audio.resetTracks()
    assert.equal(noise.setLevel.mock.calls.at(-1)?.[0], 1, 'new session')
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
  }
})

test('music still plays when the browser has no Web Audio for the noise', async () => {
  const player = { paused: true, error: null, play: vi.fn(async () => {}) }
  vi.stubGlobal('Audio', function () {
    return player
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {},
  })
  try {
    await new SessionAudio().playFocus()
    assert.equal(player.play.mock.calls.length, 1)
  } finally {
    Reflect.deleteProperty(globalThis, 'window')
    vi.unstubAllGlobals()
  }
})

test('each atmosphere plays its own focus sound, and only lofi adds the noise', async () => {
  const RAIN_URL = 'https://cdn.example.test/rain.mp3'
  const player = {
    src: '',
    paused: true,
    error: null,
    volume: 1,
    play: vi.fn(async () => {
      player.paused = false
    }),
    pause: vi.fn(() => {
      player.paused = true
    }),
  }
  vi.stubGlobal('Audio', function () {
    return player
  })
  vi.stubGlobal('window', {
    AudioContext: class {
      resume = async () => {}
    },
  })
  const noise = { start: vi.fn(), stop: vi.fn(), setLevel: vi.fn() }
  try {
    const audio = new SessionAudio()
    audio['noise'] = noise as unknown as SessionAudio['noise']

    audio.setAtmosphere('forest', RAIN_URL)
    await audio.playFocus()
    assert.equal(player.src, RAIN_URL, 'forest plays rain, not lofi')
    assert.equal(player.volume, 1, 'quiet field recordings play at full volume')
    audio.setFocusTimeRemaining(10)
    assert.equal(player.volume, 0.5, 'and still fade at the end of focus')
    audio.setFocusTimeRemaining(1500)
    assert.equal(noise.start.mock.calls.length, 0, 'no brown noise on forest')

    await audio.playBreak()
    assert.equal(player.src, BREAK_URL, 'breaks are the same for every theme')

    audio.stop()
    audio.setAtmosphere('lofi')
    await audio.playFocus()
    assert.equal(player.src, FOCUS_URL, 'lofi plays the lofi track')
    assert.equal(player.volume, 0.5, 'music stays under the full volume')
    assert.ok(noise.start.mock.calls.length > 0, 'with brown noise under it')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('a nature theme whose sound has not arrived stays quiet', async () => {
  const player = {
    src: '',
    paused: false,
    error: null,
    play: vi.fn(async () => {}),
    pause: vi.fn(),
  }
  vi.stubGlobal('Audio', function () {
    return player
  })
  try {
    const audio = new SessionAudio()
    await audio.playBreak()
    audio.setAtmosphere('ocean')
    await audio.playFocus()
    assert.equal(player.src, BREAK_URL, 'no lofi track as a stand-in')
    assert.ok(player.pause.mock.calls.length > 0, 'break music does not run on')
  } finally {
    vi.unstubAllGlobals()
  }
})
