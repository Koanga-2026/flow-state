import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import { SessionAudio } from '../../../client/lib/audio'
import { fakeAudioContext } from '../../helpers/fakeAudioContext'

const BREAK_URL = 'https://media.example.test/break-meditation.mp3'

// Every new Audio() is recorded, so tests can tell the two players apart
class FakeAudio {
  static made: FakeAudio[] = []
  src = ''
  loop = false
  preload = ''
  controls = true
  volume = 1
  muted = false
  paused = true
  currentTime = 0
  error: null | { code: number } = null
  calls = 0
  constructor() {
    FakeAudio.made.push(this)
  }
  async play() {
    this.calls++
    this.paused = false
  }
  pause() {
    this.paused = true
  }
  load() {}
}

// A browser with Web Audio, so focus music can play
function withWebAudio() {
  const fake = fakeAudioContext()
  vi.stubGlobal('window', {
    AudioContext: function () {
      return fake.context
    },
  })
  return fake
}

// Lets pending play promises (and their .then/.finally) finish
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  FakeAudio.made = []
  vi.stubEnv('VITE_BREAK_TRACK_URL', BREAK_URL)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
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
  const audio = new SessionAudio()
  const first = audio.playBreak()
  const second = audio.playBreak()
  assert.equal(first, second)
  assert.equal(player.play.mock.calls.length, 1)
  finish()
  await first
  player.error = { code: 4 }
  const retry = audio.playBreak()
  assert.equal(player.load.mock.calls.length, 1)
  assert.equal(player.play.mock.calls.length, 2)
  finish()
  await retry
})

// Only the player itself: App.sound.test.tsx checks what a browser allows
test('break music started by a click reuses its player, and resumes without restarting', async () => {
  vi.stubGlobal('Audio', FakeAudio)
  const audio = new SessionAudio()

  const started = audio.playBreak()
  const [player] = FakeAudio.made
  assert.equal(player.calls, 1, 'play is called synchronously within the click')
  await started
  assert.equal(player.src, BREAK_URL)
  assert.equal(player.loop, true)
  assert.equal(player.volume, 0.5)

  player.currentTime = 42
  await audio.playBreak()
  assert.equal(
    player.calls,
    1,
    'React updates do not interrupt active playback',
  )
  audio.stop()
  assert.equal(player.paused, true)
  await audio.playBreak()
  assert.equal(player.currentTime, 42, 'resuming continues where it left off')
  assert.equal(
    FakeAudio.made.length,
    1,
    'the player enabled by the click is reused',
  )

  audio.resetTracks()
  assert.equal(player.currentTime, 0)
  assert.equal(player.paused, true)
})

test('a click readies the break player silently, so the break can start on its own', async () => {
  vi.stubGlobal('Audio', FakeAudio)
  const audio = new SessionAudio()

  audio.primeBreakMusic()
  const [player] = FakeAudio.made
  assert.equal(player.calls, 1, 'play is called synchronously within the click')
  assert.equal(player.muted, true, 'the readying play is silent')
  assert.equal(player.src, BREAK_URL)
  await settle()
  assert.equal(player.paused, true, 'paused again once readied')
  assert.equal(player.muted, false)

  audio.primeBreakMusic()
  assert.equal(player.calls, 1, 'readied only once per visit')
  await audio.playBreak()
  assert.equal(player.paused, false)
  assert.equal(FakeAudio.made.length, 1, 'the break reuses the readied player')
})

test('starting focus music does not cancel the silent readying play', async () => {
  withWebAudio()
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('Audio', FakeAudio)
  const audio = new SessionAudio()

  audio.primeBreakMusic()
  const [player] = FakeAudio.made
  const focus = audio.playFocus()
  assert.equal(
    player.paused,
    false,
    'focus music leaves the readying play running',
  )
  await focus
  await settle()
  assert.equal(player.paused, true, 'paused by the readying play itself')
  assert.equal(player.muted, false)
})

test('readying leaves music that is already playing alone', async () => {
  vi.stubGlobal('Audio', FakeAudio)
  const audio = new SessionAudio()

  const started = audio.playBreak()
  audio.primeBreakMusic()
  const [player] = FakeAudio.made
  assert.equal(player.calls, 1)
  assert.equal(player.muted, false)
  await started
  assert.equal(player.paused, false)
})

test('a break that starts while the player is being readied keeps playing', async () => {
  vi.stubGlobal('Audio', FakeAudio)
  const audio = new SessionAudio()

  audio.primeBreakMusic()
  const [player] = FakeAudio.made
  await audio.playBreak()
  await settle()
  assert.equal(player.paused, false, 'the readying pause is skipped')
  assert.equal(player.muted, false, 'and the break is heard')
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
  vi.stubGlobal('Audio', FailingAudio)
  const audio = new SessionAudio()
  await audio.playBreak()
  failure = new Error('NotAllowedError')
  await assert.rejects(audio.playBreak(), /NotAllowedError/)
})

test('break music stays silent when no track URL is set', async () => {
  vi.stubEnv('VITE_BREAK_TRACK_URL', '')
  vi.stubGlobal('Audio', FakeAudio)
  await new SessionAudio().playBreak()
  assert.equal(FakeAudio.made.length, 0, 'no player is created')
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

test('focus plays the generated music and sound effect, and breaks switch to break music', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('Audio', FakeAudio)
  const { gains, oscillators, noises } = withWebAudio()
  const audio = new SessionAudio()

  audio.setAtmosphere('forest')
  await audio.playFocus()
  assert.equal(FakeAudio.made.length, 0, 'no recording is needed for focus')
  assert.ok(oscillators.length > 0, 'the music is playing')
  assert.ok(
    noises.some((noise) => noise.loop),
    'the rain is playing',
  )

  audio.setFocusTimeRemaining(10)
  const master = gains[0]
  assert.equal(
    master.gain.setTargetAtTime.mock.lastCall?.[0],
    0.4,
    'music and sound effect fade together at the end of focus',
  )
  audio.setFocusTimeRemaining(1500)

  await audio.playBreak()
  assert.deepEqual(
    master.gain.linearRampToValueAtTime.mock.lastCall,
    [0, 1],
    'focus fades out over one second',
  )
  const [music] = FakeAudio.made
  assert.equal(music.src, BREAK_URL, 'breaks are the same for every theme')

  await audio.playFocus()
  assert.equal(music.paused, true, 'break music does not run on into focus')
})

test('focus says why when there is no Web Audio, so sound can be turned off', async () => {
  vi.stubGlobal('window', {})
  await assert.rejects(new SessionAudio().playFocus(), /Audio is unavailable/)
})

test('after a reload, focus asks for a click instead of staying silent', async () => {
  const { context } = withWebAudio()
  Object.assign(context, { state: 'suspended' })
  vi.stubGlobal('navigator', { userActivation: { isActive: false } })

  await assert.rejects(new SessionAudio().playFocus(), {
    name: 'NotAllowedError',
  })
})

test("a flow's own music replaces the focus sound in any theme, on a loop", async () => {
  vi.useFakeTimers()
  vi.stubGlobal('Audio', FakeAudio)
  const { oscillators } = withWebAudio()
  const audio = new SessionAudio()
  audio.setAtmosphere('ocean')
  audio.setOwnTrack('https://cdn.example/mine.mp3')

  await audio.playFocus()
  const [music] = FakeAudio.made
  assert.equal(music.src, 'https://cdn.example/mine.mp3')
  assert.equal(music.loop, true)
  assert.equal(music.volume, 0.5)
  assert.equal(oscillators.length, 0, 'no generated music')
  audio.setFocusTimeRemaining(10)
  assert.equal(music.volume, 0.25, 'own music fades at the end of focus')

  await audio.playBreak()
  assert.equal(music.src, BREAK_URL, 'breaks keep their own music')

  audio.setOwnTrack(undefined)
  await audio.playFocus()
  assert.equal(music.paused, true)
  assert.ok(oscillators.length > 0, 'generated music again')
})
