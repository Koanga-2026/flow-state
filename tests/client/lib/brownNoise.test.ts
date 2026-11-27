import { test } from 'vitest'
import assert from 'node:assert/strict'
import { BrownNoise, makeBrownNoise } from '../../../client/lib/brownNoise'

// A repeatable stand-in for Math.random, so the noise is the same every run
function seededRandom(seed = 1): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

// Records what BrownNoise asks the Web Audio API to do
function fakeContext() {
  const calls: string[] = []
  const gains: { value: number; targets: number[] }[] = []
  const sources: {
    loop: boolean
    started: boolean
    stopAt?: number
    onended?: () => void
  }[] = []
  const node = { connect: (next: unknown) => next, disconnect() {} }
  const context = {
    currentTime: 5,
    sampleRate: 100,
    destination: {},
    createBuffer(_channels: number, length: number) {
      calls.push('createBuffer')
      return { length, copyToChannel() {} }
    },
    createBufferSource() {
      const source = {
        ...node,
        loop: false,
        started: false,
        stopAt: undefined as number | undefined,
        buffer: null,
        start() {
          source.started = true
        },
        stop(when: number) {
          source.stopAt = when
        },
      }
      sources.push(source)
      return source
    },
    createGain() {
      const gain = {
        value: 1,
        targets: [] as number[],
        setValueAtTime(value: number) {
          gain.value = value
        },
        setTargetAtTime(value: number) {
          gain.targets.push(value)
        },
      }
      gains.push(gain)
      return { ...node, gain, context }
    },
  }
  return { context: context as unknown as AudioContext, calls, gains, sources }
}

test('brown noise fills the length, peaks at 1 and loops without a click', () => {
  const samples = makeBrownNoise(4000, seededRandom())
  const peak = Math.max(...samples.map(Math.abs))
  assert.equal(samples.length, 4000)
  assert.ok(Math.abs(peak - 1) < 1e-6, 'loudest sample is at full scale')
  assert.ok(
    Math.abs(samples[0] - samples[samples.length - 1]) < 1e-6,
    'the end meets the start',
  )
})

test('brown noise is a deep rumble, not a hiss', () => {
  const samples = makeBrownNoise(4000, seededRandom(7))
  let change = 0
  for (let index = 1; index < samples.length; index++) {
    change += Math.abs(samples[index] - samples[index - 1])
  }
  // White noise jumps about 0.66 between samples; brown noise barely moves
  assert.ok(change / samples.length < 0.15)
})

test('start loops the noise and fades it in from silence', () => {
  const { context, gains, sources } = fakeContext()
  new BrownNoise().start(context)
  assert.equal(sources.length, 1)
  assert.equal(sources[0].loop, true)
  assert.equal(sources[0].started, true)
  assert.equal(gains[0].value, 0, 'starts silent')
  assert.equal(gains[0].targets.at(-1), 0.3, 'fades up to its soft volume')
})

test('starting twice plays once, and the noise is only made once', () => {
  const { context, calls, sources } = fakeContext()
  const noise = new BrownNoise()
  noise.start(context)
  noise.start(context)
  assert.equal(sources.length, 1)
  noise.stop()
  noise.start(context)
  assert.equal(sources.length, 2, 'can start again after stopping')
  assert.equal(calls.filter((call) => call === 'createBuffer').length, 1)
})

test('stop fades out, then stops the loop', () => {
  const { context, gains, sources } = fakeContext()
  const noise = new BrownNoise()
  noise.start(context)
  noise.stop()
  assert.equal(gains[0].targets.at(-1), 0)
  assert.ok((sources[0].stopAt ?? 0) > context.currentTime)
  assert.equal(typeof sources[0].onended, 'function', 'cleans up when done')
})

test('setLevel scales the volume, and stop before start is safe', () => {
  const { context, gains } = fakeContext()
  const noise = new BrownNoise()
  assert.doesNotThrow(() => noise.stop())
  noise.setLevel(0.5)
  noise.start(context)
  assert.equal(gains[0].targets.at(-1), 0.15)
  noise.setLevel(0)
  assert.equal(gains[0].targets.at(-1), 0)
})
