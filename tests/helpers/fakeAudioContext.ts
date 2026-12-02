// Pseudocode:
//   a stand-in for the browser's Web Audio AudioContext, which the test
//   environment doesn't have
//   -> every node can be connected, and its settings (gain, frequency, ...)
//      can be read back
//   -> oscillators and noise players are recorded, so tests can check what
//      was started and stopped
//   -> currentTime only moves when a test sets it

import { vi } from 'vitest'

function fakeParam(value = 0) {
  return {
    value,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}

export type FakeParam = ReturnType<typeof fakeParam>

function fakeNode() {
  return {
    connect: vi.fn(<T>(target: T) => target),
    disconnect: vi.fn(),
  }
}

export function fakeAudioContext() {
  const gains: { gain: FakeParam }[] = []
  const oscillators: {
    type: string
    frequency: FakeParam
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
  }[] = []
  const filters: { type: string; frequency: FakeParam }[] = []
  const noises: {
    loop: boolean
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
  }[] = []

  const context = {
    currentTime: 0,
    sampleRate: 100,
    destination: fakeNode(),
    resume: vi.fn(async () => {}),
    createGain() {
      const node = { ...fakeNode(), gain: fakeParam(1) }
      gains.push(node)
      return node
    },
    createOscillator() {
      const node = {
        ...fakeNode(),
        type: 'sine',
        frequency: fakeParam(440),
        detune: fakeParam(),
        onended: null as null | (() => void),
        addEventListener: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      oscillators.push(node)
      return node
    },
    createBiquadFilter() {
      const node = {
        ...fakeNode(),
        type: 'lowpass',
        frequency: fakeParam(350),
        Q: fakeParam(1),
      }
      filters.push(node)
      return node
    },
    createBufferSource() {
      const node = {
        ...fakeNode(),
        buffer: null as unknown,
        loop: false,
        onended: null as null | (() => void),
        addEventListener: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      noises.push(node)
      return node
    },
    createStereoPanner() {
      return { ...fakeNode(), pan: fakeParam() }
    },
    createDelay() {
      return { ...fakeNode(), delayTime: fakeParam() }
    },
    createConvolver() {
      return { ...fakeNode(), buffer: null as unknown }
    },
    createBuffer(channels: number, length: number) {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length),
      )
      return { getChannelData: (channel: number) => data[channel] }
    },
  }

  return { context, gains, oscillators, filters, noises }
}
