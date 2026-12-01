// The quiet sound effect under the focus music, made live in the browser.
//
// Pseudocode:
//   - Each theme has its own sound, built from shaped noise:
//       lofi   -> café murmur that rises and falls, with the odd cup clink
//       forest -> steady rain with scattered heavier drops
//       ocean  -> waves that swell in and out every nine seconds
//       dusk   -> a low night hum with crickets chirping left and right
//   - start(theme) builds the steady part of the sound.
//   - schedule(until) queues the small events (drops, chirps, clinks) up to
//     a time on the audio clock, so they never stutter.
//   - stop(at) ends every sound at that time (so the caller can fade first).
//   - Everything goes to the output node; FocusMusic sets its volume.
import type { Theme } from '../../models/session'

type Noise = 'pink' | 'brown'

const RAIN_DROP_SECONDS = 0.09
const CRICKET_SECONDS = [0.7, 1.1]
const CAFE_SWELL_SECONDS = 1.5
const CAFE_CLINK_SECONDS = 4

export class FocusEffects {
  private theme?: Theme
  private noise: Partial<Record<Noise, AudioBuffer>> = {}
  private sources = new Set<AudioScheduledSourceNode>()
  private ending = new Set<AudioScheduledSourceNode>()
  private nodes: AudioNode[] = []
  private murmur?: GainNode
  private next: number[] = []

  constructor(
    private context: AudioContext,
    private output: AudioNode,
  ) {}

  start(theme: Theme): void {
    this.stop(this.context.currentTime)
    // A sound still fading out would come back at full volume, so end it now
    this.ending.forEach((source) => source.stop())
    this.ending.clear()
    this.theme = theme
    const now = this.context.currentTime
    // One "next event" time per kind of event this theme has
    this.next = [now, now]
    if (theme === 'lofi') this.startCafe()
    if (theme === 'forest') this.startRain()
    if (theme === 'ocean') this.startWaves()
    if (theme === 'dusk') this.startNightHum()
  }

  stop(at: number): void {
    this.sources.forEach((source) => {
      source.stop(at)
      this.ending.add(source)
    })
    this.sources.clear()
    // Disconnect once the sounds have ended, so the fade is heard
    const nodes = this.nodes
    this.nodes = []
    const delay = Math.max(0, at - this.context.currentTime) * 1000
    setTimeout(() => nodes.forEach((node) => node.disconnect()), delay + 100)
    this.murmur = undefined
    this.theme = undefined
  }

  schedule(until: number): void {
    if (this.theme === 'forest') {
      this.repeat(0, RAIN_DROP_SECONDS, until, (at) =>
        this.rainDrop(at + Math.random() * 0.2),
      )
    }
    if (this.theme === 'dusk') {
      CRICKET_SECONDS.forEach((every, index) =>
        this.repeat(index, every, until, (at) =>
          this.chirp(at + Math.random() * 0.3),
        ),
      )
    }
    if (this.theme === 'lofi') {
      this.repeat(0, CAFE_SWELL_SECONDS, until, (at) =>
        this.murmur?.gain.setTargetAtTime(0.35 + Math.random() * 0.3, at, 0.8),
      )
      this.repeat(1, CAFE_CLINK_SECONDS, until, (at) => {
        if (Math.random() < 0.5) this.clink(at)
      })
    }
  }

  private repeat(
    slot: number,
    every: number,
    until: number,
    play: (at: number) => void,
  ): void {
    while (this.next[slot] < until) {
      this.next[slot] += every
      play(this.next[slot])
    }
  }

  // Pink noise is like rain or a crowd; brown noise is deeper, like surf
  private noiseBuffer(type: Noise): AudioBuffer {
    const cached = this.noise[type]
    if (cached) return cached
    const length = this.context.sampleRate * 4
    const buffer = this.context.createBuffer(2, length, this.context.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      let b0 = 0
      let b1 = 0
      let b2 = 0
      let last = 0
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1
        if (type === 'brown') {
          last = (last + 0.02 * white) / 1.02
          data[i] = last * 3.5
        } else {
          b0 = 0.99765 * b0 + white * 0.099
          b1 = 0.963 * b1 + white * 0.2965
          b2 = 0.57 * b2 + white * 1.0526
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.15
        }
      }
    }
    this.noise[type] = buffer
    return buffer
  }

  private loop(type: Noise): AudioBufferSourceNode {
    const source = this.context.createBufferSource()
    source.buffer = this.noiseBuffer(type)
    source.loop = true
    this.sources.add(source)
    source.start()
    return source
  }

  private filter(
    type: BiquadFilterType,
    frequency: number,
    q = 1,
  ): BiquadFilterNode {
    const filter = this.context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    this.nodes.push(filter)
    return filter
  }

  private gain(value: number): GainNode {
    const gain = this.context.createGain()
    gain.gain.value = value
    this.nodes.push(gain)
    return gain
  }

  // A one-off sound that cleans up after itself
  private once(source: AudioScheduledSourceNode, start: number, end: number) {
    this.sources.add(source)
    source.onended = () => {
      this.sources.delete(source)
      this.ending.delete(source)
      source.disconnect()
    }
    source.start(start)
    source.stop(end)
  }

  private startRain(): void {
    this.loop('pink')
      .connect(this.filter('highpass', 900))
      .connect(this.filter('lowpass', 7000))
      .connect(this.gain(0.9))
      .connect(this.output)
  }

  private rainDrop(at: number): void {
    const drop = this.context.createBufferSource()
    drop.buffer = this.noiseBuffer('pink')
    const tone = this.context.createBiquadFilter()
    tone.type = 'bandpass'
    tone.frequency.value = 2000 + Math.random() * 3000
    tone.Q.value = 3
    const envelope = this.context.createGain()
    envelope.gain.setValueAtTime(0.25, at)
    envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
    drop.connect(tone).connect(envelope).connect(this.output)
    drop.addEventListener('ended', () => {
      tone.disconnect()
      envelope.disconnect()
    })
    this.once(drop, at, at + 0.06)
  }

  private startWaves(): void {
    const tone = this.filter('lowpass', 600)
    const level = this.gain(0.2)
    this.loop('brown').connect(tone).connect(level).connect(this.output)
    // One slow wave lifts both the volume and the brightness together
    const swell = this.context.createOscillator()
    swell.frequency.value = 1 / 9
    swell.connect(this.gain(0.35)).connect(level.gain)
    swell.connect(this.gain(500)).connect(tone.frequency)
    this.sources.add(swell)
    swell.start()
  }

  private startNightHum(): void {
    this.loop('brown')
      .connect(this.filter('lowpass', 300))
      .connect(this.gain(0.15))
      .connect(this.output)
  }

  // Three quick high pulses, placed somewhere between left and right
  private chirp(at: number): void {
    const pitch = 4200 + Math.random() * 600
    const pan = this.context.createStereoPanner()
    pan.pan.value = Math.random() * 1.6 - 0.8
    pan.connect(this.output)
    for (let pulse = 0; pulse < 3; pulse++) {
      const start = at + pulse * 0.06
      const tone = this.context.createOscillator()
      tone.frequency.value = pitch
      const envelope = this.context.createGain()
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(0.03, start + 0.01)
      envelope.gain.linearRampToValueAtTime(0, start + 0.04)
      tone.connect(envelope).connect(pan)
      tone.addEventListener('ended', () => {
        envelope.disconnect()
        if (pulse === 2) pan.disconnect()
      })
      this.once(tone, start, start + 0.05)
    }
  }

  private startCafe(): void {
    this.murmur = this.gain(0.5)
    this.loop('pink')
      .connect(this.filter('bandpass', 500, 0.8))
      .connect(this.murmur)
      .connect(this.output)
  }

  private clink(at: number): void {
    const tone = this.context.createOscillator()
    tone.frequency.value = 2500 + Math.random() * 1500
    const envelope = this.context.createGain()
    envelope.gain.setValueAtTime(0.02, at)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.4)
    tone.connect(envelope).connect(this.output)
    tone.addEventListener('ended', () => envelope.disconnect())
    this.once(tone, at, at + 0.45)
  }
}
