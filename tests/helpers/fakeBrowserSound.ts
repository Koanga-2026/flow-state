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

export type SoundRule = 'page' | 'player'

const BREATH_LOOP_SECONDS = 16
// Ticks and chimes are shorter than this, and music notes are longer
const LONGEST_CUE_SECONDS = 2
const ACTIVE_AFTER_CLICK_MS = 5000
const PLAYER_START_MS = 100

// Plain recorders rather than vi.fn(): a minute of music is thousands of
// nodes, and Vitest keeps every mock until the file ends
class FakeParam {
  constructor(public value = 0) {}
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
  cancelScheduledValues() {}
}

class FakeNode {
  outputs: unknown[] = []
  gain = new FakeParam(1)
  frequency = new FakeParam(440)
  detune = new FakeParam()
  Q = new FakeParam(1)
  pan = new FakeParam()
  delayTime = new FakeParam()
  buffer: unknown = null
  type = ''
  connect<T>(target: T): T {
    this.outputs.push(target)
    return target
  }
  disconnect() {}
}

// A node that makes sound, for as long as it was told to
class FakeSource extends FakeNode {
  loop = false
  loopEnd = 0
  startsAt = Infinity
  endsAt = Infinity
  onended: null | (() => void) = null
  constructor(private clock: () => number) {
    super()
  }
  start(when?: number) {
    this.startsAt = when || this.clock()
  }
  stop(when?: number) {
    this.endsAt = when ?? this.clock()
  }
  addEventListener() {}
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
  const speakers = new FakeNode()
  const oscillators: FakeSource[] = []
  const recordings: FakeSource[] = []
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

  const source = (list: FakeSource[]) => {
    const node = new FakeSource(clock)
    list.push(node)
    return node
  }
  const context = {
    sampleRate: 100,
    destination: speakers,
    get currentTime() {
      return clock()
    },
    get state() {
      return state
    },
    async resume() {
      if (rule === 'page' ? lastClick !== null : isInClick) state = 'running'
    },
    async decodeAudioData() {
      return {}
    },
    createOscillator: () => source(oscillators),
    createBufferSource: () => source(recordings),
    createGain: () => new FakeNode(),
    createBiquadFilter: () => new FakeNode(),
    createStereoPanner: () => new FakeNode(),
    createDelay: () => new FakeNode(),
    createConvolver: () => new FakeNode(),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length),
      )
      return { getChannelData: (channel: number) => data[channel] }
    },
  }

  vi.stubGlobal('DOMException', BrowserException)
  vi.stubGlobal('Audio', FakePlayer)
  vi.stubGlobal('AudioContext', function () {
    return context
  })
  Object.defineProperty(navigator, 'userActivation', {
    configurable: true,
    get: () => ({
      isActive:
        lastClick !== null && Date.now() - lastClick < ACTIVE_AFTER_CLICK_MS,
      hasBeenActive: lastClick !== null,
    }),
  })

  const lengthOf = (node: FakeSource) => node.endsAt - node.startsAt
  const isSounding = (node: FakeSource) =>
    node.startsAt <= clock() && node.endsAt > clock() && reachesSpeakers(node)

  // Follows the wiring, so a node that only controls another one (such as
  // the wobble in the volume) does not count as sound
  function reachesSpeakers(node: unknown, seen = new Set()): boolean {
    if (node === speakers) return true
    if (!(node instanceof FakeNode) || seen.has(node)) return false
    seen.add(node)
    return node.outputs.some((next) => reachesSpeakers(next, seen))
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
      const isMusic = oscillators.some(
        (node) => isSounding(node) && lengthOf(node) > LONGEST_CUE_SECONDS,
      )
      if (isMusic) heard.push('focus music')
      const isBreathing = recordings.some(
        (node) => isSounding(node) && node.loopEnd === BREATH_LOOP_SECONDS,
      )
      if (isBreathing) heard.push('breathing')
      return heard
    },

    notes(frequency?: number) {
      return oscillators
        .filter(
          (node) =>
            node.startsAt < Infinity &&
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
