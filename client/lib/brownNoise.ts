// Pseudocode:
//   - makeBrownNoise: random "white" noise, added into a running total that
//     slowly drifts back to zero. That gives brown noise: a deep, soft rumble.
//   - Tilt the samples so the last one meets the first, so the loop never clicks.
//   - BrownNoise.start: loop the samples through a volume control, fading in
//     slowly. stop fades out. setLevel scales it (the focus fade uses this).
const NOISE_SECONDS = 8
const NOISE_VOLUME = 0.3 // under the music, but loud enough for laptop speakers
const FADE_SECONDS = 0.7 // the app's slow, calm motion
const LEAK = 0.06 // lower is deeper; laptop speakers cannot play the deepest rumble

export function makeBrownNoise(
  length: number,
  random: () => number = Math.random,
): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(length)
  let total = 0
  for (let index = 0; index < length; index++) {
    total = (total + LEAK * (random() * 2 - 1)) / (1 + LEAK)
    samples[index] = total
  }
  const drift = samples[length - 1] - samples[0]
  let peak = 0
  for (let index = 0; index < length; index++) {
    samples[index] -= (drift * index) / (length - 1)
    peak = Math.max(peak, Math.abs(samples[index]))
  }
  if (peak > 0) {
    for (let index = 0; index < length; index++) samples[index] /= peak
  }
  return samples
}

export class BrownNoise {
  private buffer?: AudioBuffer
  private source?: AudioBufferSourceNode
  private gain?: GainNode
  private level = 1

  start(context: AudioContext): void {
    if (this.source) return
    // Made once per visit: eight seconds of noise is a lot of maths
    this.buffer ??= this.makeBuffer(context)
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = this.buffer
    source.loop = true
    gain.gain.setValueAtTime(0, context.currentTime)
    source.connect(gain).connect(context.destination)
    source.start()
    this.source = source
    this.gain = gain
    this.applyVolume()
  }

  stop(): void {
    const { source, gain } = this
    if (!source || !gain) return
    const now = gain.context.currentTime
    gain.gain.setTargetAtTime(0, now, FADE_SECONDS / 3)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.stop(now + FADE_SECONDS * 2)
    this.source = undefined
    this.gain = undefined
  }

  // 1 is full volume, 0 is silent
  setLevel(level: number): void {
    this.level = level
    this.applyVolume()
  }

  private makeBuffer(context: AudioContext): AudioBuffer {
    const length = NOISE_SECONDS * context.sampleRate
    const buffer = context.createBuffer(1, length, context.sampleRate)
    buffer.copyToChannel(makeBrownNoise(length), 0)
    return buffer
  }

  private applyVolume(): void {
    if (!this.gain) return
    const now = this.gain.context.currentTime
    this.gain.gain.setTargetAtTime(
      NOISE_VOLUME * this.level,
      now,
      FADE_SECONDS / 3,
    )
  }
}
