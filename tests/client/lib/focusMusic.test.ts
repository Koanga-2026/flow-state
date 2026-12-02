import { afterEach, beforeEach, test, vi } from 'vitest'
import assert from 'node:assert/strict'
import { FocusMusic } from '../../../client/lib/focusMusic'
import { fakeAudioContext } from '../../helpers/fakeAudioContext'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function setUp() {
  const fake = fakeAudioContext()
  const music = new FocusMusic(fake.context as unknown as AudioContext)
  const padVoices = () =>
    fake.oscillators.filter(
      (oscillator) => 'type' in oscillator && oscillator.type === 'sawtooth',
    )
  return { ...fake, music, padVoices }
}

test('the music pulses 16 times a second and queues two chords ahead', () => {
  const { music, oscillators, padVoices } = setUp()

  music.start()

  assert.equal(oscillators[0].frequency.value, 16, 'the focus pulse')
  assert.equal(
    padVoices().length,
    16,
    'two chords of four notes, two voices each',
  )
  assert.equal(music.isPlaying, true)
})

test('starting again while playing does not stack a second copy', () => {
  const { music, padVoices } = setUp()

  music.start()
  music.start()

  assert.equal(padVoices().length, 16)
})

test('the next chord is queued as the audio clock moves on', () => {
  const { context, music, padVoices } = setUp()

  music.start()
  context.currentTime = 8
  vi.advanceTimersByTime(1000)

  assert.equal(padVoices().length, 24)
})

test('stop fades everything out over one second and queues no more', () => {
  const { context, gains, music, padVoices } = setUp()

  music.start()
  context.currentTime = 2
  music.stop()
  context.currentTime = 30
  vi.advanceTimersByTime(5000)

  assert.equal(music.isPlaying, false)
  const master = gains[0]
  assert.deepEqual(master.gain.linearRampToValueAtTime.mock.lastCall, [0, 3])
  assert.equal(padVoices().length, 16)
  for (const voice of padVoices()) {
    assert.deepEqual(voice.stop.mock.lastCall, [3], 'ends with the fade')
  }
})

test('starting again during the fade ends the fading notes at once', () => {
  const { music, padVoices } = setUp()

  music.start()
  music.stop()
  music.start()

  const first = padVoices().slice(0, 16)
  for (const voice of first) {
    assert.deepEqual(voice.stop.mock.lastCall, [], 'stopped now')
  }
  assert.equal(padVoices().length, 32, 'a fresh start')
})

test('the theme sound effect plays under the music, and changes with the theme', () => {
  const { filters, music, noises } = setUp()

  music.setTheme('forest')
  music.start()
  const rain = noises.find((noise) => noise.loop)
  assert.ok(rain, 'steady rain')
  assert.ok(
    noises.some((noise) => !noise.loop),
    'with drops scheduled ahead',
  )

  music.setTheme('dusk')
  assert.ok(rain.stop.mock.calls.length > 0, 'the rain ends')
  assert.ok(
    filters.some(
      (filter) => filter.type === 'lowpass' && filter.frequency.value === 300,
    ),
    'the night hum starts',
  )
})

test('setLevel scales the whole mix for the end-of-focus fade', () => {
  const { gains, music } = setUp()

  music.start()
  music.setLevel(0.5)

  const master = gains[0]
  assert.equal(master.gain.setTargetAtTime.mock.lastCall?.[0], 0.4)
})

test('each theme has its own tone, darker for dusk and brighter for ocean', () => {
  const { filters, music } = setUp()

  music.setTheme('dusk')
  music.start()
  const dusk = filters[0].frequency.value
  music.setTheme('ocean')
  const ocean = filters[0].frequency.value

  assert.ok(dusk < ocean)
})

test('raindrops are queued only a few seconds ahead, to save CPU', () => {
  const { context, music, noises } = setUp()
  const latestDrop = () =>
    Math.max(
      ...noises
        .filter((noise) => !noise.loop)
        .map((noise) => noise.start.mock.calls[0][0] as number),
    )

  music.setTheme('forest')
  music.start()
  assert.ok(latestDrop() < 3.5, 'no further ahead than about 3 seconds')

  context.currentTime = 2
  vi.advanceTimersByTime(1000)
  assert.ok(latestDrop() > 4.5, 'more are queued as the clock moves on')
  assert.ok(latestDrop() < 5.5)
})
