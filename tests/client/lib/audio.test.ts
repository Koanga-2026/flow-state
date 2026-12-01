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

test('recorded breathing follows the 16-second square and resumes at the guide offset', async () => {
  const sources: {
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    loop: boolean
    loopEnd: number
  }[] = []
  const gain = { gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }
  const context = {
    currentTime: 10,
    resume: vi.fn(async () => {}),
    decodeAudioData: vi.fn(async () => ({ duration: 16 })),
    createGain: () => gain,
    createBufferSource: () => {
      const source = {
        start: vi.fn(),
        stop: vi.fn(),
        loop: false,
        loopEnd: 0,
        connect: () => gain,
        disconnect: vi.fn(),
      }
      sources.push(source)
      return source
    },
  }
  vi.stubGlobal('window', {
    AudioContext: function () {
      return context
    },
  })
  const fetchRecording = vi.fn(async () => ({
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(0),
  }))
  vi.stubGlobal('fetch', fetchRecording)
  try {
    const audio = new SessionAudio()
    audio.setBreathingTime(0.5)
    await vi.waitFor(() => assert.equal(sources.length, 1))
    assert.deepEqual(sources[0].start.mock.calls[0], [10, 0.5])
    assert.equal(sources[0].loop, true)
    assert.equal(sources[0].loopEnd, 16)
    context.currentTime = 10.5
    audio.setBreathingTime(1)
    assert.equal(
      sources.length,
      1,
      'timer updates do not restart the recording',
    )
    audio.setBreathingTime(null)
    assert.equal(sources[0].stop.mock.calls.length, 1)
    audio.setBreathingTime(2)
    await vi.waitFor(() => assert.equal(sources.length, 2))
    assert.deepEqual(sources[1].start.mock.calls[0], [10.5, 2])
    assert.equal(fetchRecording.mock.calls.length, 1, 'recording is cached')
    audio.stop()
    assert.equal(sources[1].stop.mock.calls.length, 1)
    audio.setBreathingTime(3)
    audio.stop()
    await Promise.resolve()
    assert.equal(
      sources.length,
      2,
      'pending playback cannot start after stopping',
    )
  } finally {
    vi.unstubAllGlobals()
  }
})

test('each atmosphere plays only its own focus sound', async () => {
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
  // Web Audio only makes the chime and ticks, so focus should never open it
  const openAudioContext = vi.fn()
  vi.stubGlobal('window', {
    AudioContext: class {
      constructor() {
        openAudioContext()
      }
      resume = async () => {}
    },
  })
  try {
    const audio = new SessionAudio()

    audio.setAtmosphere('forest', RAIN_URL)
    await audio.playFocus()
    assert.equal(player.src, RAIN_URL, 'forest plays rain, not lofi')
    assert.equal(player.volume, 0.85, 'forest plays a little below full volume')
    audio.setFocusTimeRemaining(10)
    assert.equal(player.volume, 0.425, 'forest still fades at the end of focus')
    audio.setFocusTimeRemaining(1500)

    await audio.playBreak()
    assert.equal(player.src, BREAK_URL, 'breaks are the same for every theme')

    audio.stop()
    audio.setAtmosphere('lofi')
    await audio.playFocus()
    assert.equal(player.src, FOCUS_URL, 'lofi plays the lofi track')
    assert.equal(player.volume, 0.5, 'music stays under the full volume')
    assert.equal(openAudioContext.mock.calls.length, 0, 'and nothing under it')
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

test("a flow's own music replaces the focus sound in any theme, on a loop", async () => {
  const player = {
    src: '',
    loop: false,
    volume: 1,
    paused: true,
    play: async () => {},
    pause: () => {},
  }
  vi.stubGlobal('Audio', function () {
    return player
  })
  const audio = new SessionAudio()
  audio.setAtmosphere('ocean', 'https://cdn.example/waves.mp3')
  audio.setOwnTrack('https://cdn.example/mine.mp3')

  await audio.playFocus()
  assert.equal(player.src, 'https://cdn.example/mine.mp3')
  assert.equal(player.loop, true)
  assert.equal(player.volume, 0.5, 'music volume, not the louder waves one')
  await audio.playBreak()
  assert.equal(player.src, BREAK_URL, 'breaks keep their own music')

  audio.setOwnTrack(undefined)
  await audio.playFocus()
  assert.equal(player.src, 'https://cdn.example/waves.mp3')
})
