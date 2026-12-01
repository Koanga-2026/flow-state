// Pseudocode:
//   a stand-in for a browser's sound, which follows the real rules about
//   when a page may make noise, so a test fails when a person would hear
//   nothing
//     'page'   -> any sound is allowed once the page has been clicked
//                 (Chrome and Firefox on a computer)
//     'player' -> each <audio> player must have been used inside a click
//                 before it may play on its own (Safari, iPhones)
//   click      -> run something as a person's click
//   heard      -> what can be heard at this moment
//   notes      -> every short Web Audio note so far (ticks and chimes)
//   block      -> refuse every player, whatever was clicked
//   break(url) -> a file that cannot be loaded
//
// The sound clock follows Date.now(), so it moves with fake timers.

import { vi } from 'vitest'
import { fakeAudioContext } from './fakeAudioContext'

export type SoundRule = 'page' | 'player'

const BREATH_LOOP_SECONDS = 16
// Ticks and chimes are shorter than this, and music notes are longer
const LONGEST_CUE_SECONDS = 2
const ACTIVE_AFTER_CLICK_MS = 5000
const PLAYER_START_MS = 100

interface Calls {
  mock: { calls: unknown[][] }
}

interface Source {
  connect?: Calls
  start: Calls
  stop: Calls
  loopEnd?: number
}

// jsdom's own DOMException is not an Error, as it is in a real browser
class BrowserException extends Error {
  constructor(message: string, name: string) {
    super(message)
    this.name = name
  }
}

export function fakeBrowserSound(rule: SoundRule) {
  const startedAt = Date.now()
  const clock = () => (Date.now() - startedAt) / 1000
  const fake = fakeAudioContext()
  const players: FakePlayer[] = []
  const broken = new Set<string>()
  let isInClick = false
  let lastClick: number | null = null
  let isBlocked = false
  let state: 'suspended' | 'running' = 'suspended'

  // As measured in a real browser: starting takes a moment, and pausing or
  // changing the file meanwhile cancels it. Changing the file also pauses.
  class FakePlayer {
    loop = false
    preload = ''
    controls = true
    volume = 1
    muted = false
    paused = true
    currentTime = 0
    error: null | { code: number } = null
    isTrusted = false
    isPlaying = false
    private file = ''
    private attempt = 0
    constructor() {
      players.push(this)
    }
    get src() {
      return this.file
    }
    set src(file: string) {
      this.file = file
      this.pause()
    }
    async play() {
      // Counts even if the start is cancelled, as measured
      if (isInClick) this.isTrusted = true
      const isAllowed = rule === 'page' ? lastClick !== null : this.isTrusted
      if (isBlocked || !isAllowed) {
        throw new BrowserException('Blocked', 'NotAllowedError')
      }
      this.paused = false
      if (!this.file) return new Promise<void>(() => {})
      const attempt = ++this.attempt
      await new Promise((resolve) => setTimeout(resolve, PLAYER_START_MS))
      if (attempt !== this.attempt) {
        throw new BrowserException('Cancelled', 'AbortError')
      }
      if (broken.has(this.file)) {
        throw new BrowserException('Cannot load', 'NotSupportedError')
      }
      this.isPlaying = true
    }
    pause() {
      this.paused = true
      this.stopPlaying()
    }
    load() {
      if (isInClick) this.isTrusted = true
    }
    private stopPlaying() {
      this.attempt++
      this.isPlaying = false
    }
  }

  Object.defineProperties(fake.context, {
    currentTime: { get: clock },
    state: { get: () => state },
  })
  Object.assign(fake.context, {
    resume: async () => {
      if (rule === 'page' ? lastClick !== null : isInClick) state = 'running'
    },
    decodeAudioData: async () => ({}),
  })

  vi.stubGlobal('DOMException', BrowserException)
  vi.stubGlobal('Audio', FakePlayer)
  vi.stubGlobal('AudioContext', function () {
    return fake.context
  })
  Object.defineProperty(navigator, 'userActivation', {
    configurable: true,
    get: () => ({
      isActive:
        lastClick !== null && Date.now() - lastClick < ACTIVE_AFTER_CLICK_MS,
      hasBeenActive: lastClick !== null,
    }),
  })

  const startOf = (node: Source) => {
    const [when] = node.start.mock.calls[0] ?? [Infinity]
    return (when as number | undefined) ?? 0
  }
  const endOf = (node: Source) => {
    const last = node.stop.mock.calls.at(-1)
    return last ? ((last[0] as number | undefined) ?? -Infinity) : Infinity
  }
  const lengthOf = (node: Source) => endOf(node) - startOf(node)
  const isSounding = (node: Source) =>
    startOf(node) <= clock() && endOf(node) > clock() && reachesSpeakers(node)

  // Follows the wiring, so a node that only controls another one (such as
  // the wobble in the volume) does not count as sound
  function reachesSpeakers(node: unknown, seen = new Set()): boolean {
    if (node === fake.context.destination) return true
    if (seen.has(node)) return false
    seen.add(node)
    const { connect } = node as { connect?: Calls }
    return !!connect?.mock.calls.some(([next]) => reachesSpeakers(next, seen))
  }

  return {
    click<T>(action: () => T): T {
      isInClick = true
      lastClick = Date.now()
      try {
        return action()
      } finally {
        isInClick = false
      }
    },

    heard(): string[] {
      const heard = players
        .filter((player) => player.isPlaying && !player.muted)
        .filter((player) => player.volume > 0)
        .map(({ src }) => src)
      if (state !== 'running') return heard
      const isMusic = fake.oscillators.some(
        (node) => isSounding(node) && lengthOf(node) > LONGEST_CUE_SECONDS,
      )
      if (isMusic) heard.push('focus music')
      const isBreathing = fake.noises.some(
        (node) =>
          isSounding(node) && (node as Source).loopEnd === BREATH_LOOP_SECONDS,
      )
      if (isBreathing) heard.push('breathing')
      return heard
    },

    notes(frequency?: number) {
      return fake.oscillators
        .filter(
          (node) =>
            node.start.mock.calls.length > 0 &&
            lengthOf(node) < LONGEST_CUE_SECONDS &&
            reachesSpeakers(node),
        )
        .map((node) => node.frequency.value)
        .filter((value) => frequency === undefined || value === frequency)
    },

    block(value: boolean) {
      isBlocked = value
    },

    break(url: string) {
      broken.add(url)
    },

    remove() {
      Reflect.deleteProperty(navigator, 'userActivation')
      Reflect.deleteProperty(navigator, 'audioSession')
    },
  }
}
