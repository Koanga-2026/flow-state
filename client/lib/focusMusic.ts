// Focus music made live in the browser, in the style of brain.fm.
//
// Pseudocode:
//   - Three layers: slow synth chords (pads), a soft bass note under each
//     chord, and a few gentle plucks with an echo.
//   - All three go through a "pulse": the volume wobbles 16 times a second.
//     That fast, steady pulse is what brain.fm's research says helps people
//     stay focused, and it gives the music its choppy, fluttery sound.
//   - Each theme has its own four chords and tone (Dusk darker, Ocean
//     brighter). A chord lasts 8 seconds, then the next one starts.
//   - Chords are scheduled a little ahead on the audio clock so a busy page
//     never makes the music stutter. Sound effect events (raindrops, chirps,
//     clinks) are queued only a few seconds ahead: each queued one costs CPU
//     even before it plays, and rain has about 11 a second.
//   - Under the music, quietly and without the pulse, the theme's sound
//     effect plays (café, rain, waves, crickets; see FocusEffects).
//   - setLevel scales the whole mix, for the fade at the end of focus.
//   - stop fades everything out over one second (echo and reverb tails
//     included), then ends it; start begins again from the first chord.
//   - The mix (pulse speed and strength, layer volumes) was tuned by ear on
//     a test page.
import type { Theme } from '../../models/session'
import { FocusEffects } from './focusEffects'

interface ThemeSound {
  chords: number[][] // MIDI note numbers, four notes per chord
  brightness: number // how open the pads sound, as a filter cutoff in Hz
}

const THEME_SOUNDS: Record<Theme, ThemeSound> = {
  lofi: {
    chords: [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [48, 52, 55, 59],
      [55, 59, 62, 65],
    ],
    brightness: 1100,
  },
  forest: {
    chords: [
      [50, 57, 62, 64],
      [55, 59, 62, 66],
      [52, 55, 59, 62],
      [48, 55, 60, 62],
    ],
    brightness: 1500,
  },
  ocean: {
    chords: [
      [52, 59, 64, 66],
      [57, 61, 64, 68],
      [49, 56, 61, 64],
      [54, 61, 64, 69],
    ],
    brightness: 1800,
  },
  dusk: {
    chords: [
      [45, 52, 57, 60],
      [41, 48, 53, 57],
      [43, 50, 55, 58],
      [40, 47, 52, 55],
    ],
    brightness: 800,
  },
}

const CHORD_SECONDS = 8
const RELEASE_SECONDS = 3
// Two chords ahead, so a slowed-down background tab still has music queued
const SCHEDULE_AHEAD_SECONDS = CHORD_SECONDS * 2
// Queuing 16 seconds of raindrops tripled Forest's CPU use; 3 seconds still
// covers a background tab whose timer only runs once a second
const EFFECTS_AHEAD_SECONDS = 3
const PULSE_HZ = 16
const PULSE_STRENGTH = 0.6
const MASTER_VOLUME = 0.8
const PAD_VOLUME = 0.7
const BASS_VOLUME = 0.3
const NOTES_VOLUME = 0.4
const EFFECTS_VOLUME = 0.15
const STOP_FADE_SECONDS = 1

function frequency(midiNote: number): number {
  return 440 * Math.pow(2, (midiNote - 69) / 12)
}

// A short burst of fading noise sounds like a room's echo
function makeReverb(context: AudioContext): ConvolverNode {
  const length = context.sampleRate * 4
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.5)
    }
  }
  const reverb = context.createConvolver()
  reverb.buffer = buffer
  return reverb
}

interface Mix {
  master: GainNode
  filter: BiquadFilterNode
  pad: GainNode
  bass: GainNode
  notes: GainNode
  effects: FocusEffects
}

export class FocusMusic {
  private mix?: Mix
  private theme: Theme = 'lofi'
  private level = 1
  private timer?: ReturnType<typeof setInterval>
  private nextChordAt = 0
  private chordIndex = 0
  private sources = new Set<AudioScheduledSourceNode>()
  private fading = new Set<AudioScheduledSourceNode>()

  constructor(private context: AudioContext) {}

  get isPlaying(): boolean {
    return this.timer !== undefined
  }

  setTheme(theme: Theme): void {
    const isChange = theme !== this.theme
    this.theme = theme
    if (!this.mix) return
    this.mix.filter.frequency.value = THEME_SOUNDS[theme].brightness
    if (isChange && this.isPlaying) this.mix.effects.start(theme)
  }

  setLevel(level: number): void {
    this.level = level
    if (this.mix && this.isPlaying)
      this.mix.master.gain.setTargetAtTime(
        MASTER_VOLUME * level,
        this.context.currentTime,
        0.05,
      )
  }

  start(): void {
    if (this.isPlaying) return
    const mix = (this.mix ??= this.build())
    const now = this.context.currentTime
    // Anything still fading from a quick pause would jump back to full volume
    this.fading.forEach((source) => source.stop())
    this.fading.clear()
    mix.master.gain.cancelScheduledValues(now)
    mix.master.gain.setValueAtTime(MASTER_VOLUME * this.level, now)
    mix.effects.start(this.theme)
    this.chordIndex = 0
    this.nextChordAt = now + 0.1
    this.schedule()
    this.timer = setInterval(() => this.schedule(), 1000)
  }

  stop(): void {
    if (!this.isPlaying || !this.mix) return
    clearInterval(this.timer)
    this.timer = undefined
    const now = this.context.currentTime
    const end = now + STOP_FADE_SECONDS
    const master = this.mix.master.gain
    master.cancelScheduledValues(now)
    master.setValueAtTime(master.value, now)
    master.linearRampToValueAtTime(0, end)
    this.sources.forEach((source) => {
      source.stop(end)
      this.fading.add(source)
    })
    this.sources.clear()
    this.mix.effects.stop(end)
  }

  private build(): Mix {
    const context = this.context
    const master = context.createGain()
    master.connect(context.destination)

    // The pulse: a steady level plus a fast sine wobble on top of it
    const pulse = context.createGain()
    pulse.gain.value = 1 - PULSE_STRENGTH / 2
    const wobble = context.createOscillator()
    wobble.frequency.value = PULSE_HZ
    const wobbleDepth = context.createGain()
    wobbleDepth.gain.value = PULSE_STRENGTH / 2
    wobble.connect(wobbleDepth).connect(pulse.gain)
    wobble.start()
    pulse.connect(master)

    const music = context.createGain()
    music.gain.value = 0.9
    const dry = context.createGain()
    dry.gain.value = 0.7
    const reverbLevel = context.createGain()
    reverbLevel.gain.value = 0.45
    music.connect(dry).connect(pulse)
    music.connect(makeReverb(context)).connect(reverbLevel).connect(pulse)

    // The pads slowly open and close so they never sound frozen
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.7
    filter.frequency.value = THEME_SOUNDS[this.theme].brightness
    const sweep = context.createOscillator()
    sweep.frequency.value = 0.05
    const sweepDepth = context.createGain()
    sweepDepth.gain.value = 300
    sweep.connect(sweepDepth).connect(filter.frequency)
    sweep.start()

    const pad = context.createGain()
    pad.gain.value = PAD_VOLUME
    pad.connect(filter).connect(music)
    const bass = context.createGain()
    bass.gain.value = BASS_VOLUME
    bass.connect(music)
    // Sound effects skip the pulse, so they sound natural
    const effectsLevel = context.createGain()
    effectsLevel.gain.value = EFFECTS_VOLUME
    effectsLevel.connect(master)
    const effects = new FocusEffects(context, effectsLevel)

    const notes = context.createGain()
    notes.gain.value = NOTES_VOLUME
    const echo = context.createDelay()
    echo.delayTime.value = 0.45
    const echoFeedback = context.createGain()
    echoFeedback.gain.value = 0.35
    notes.connect(music)
    notes.connect(echo).connect(echoFeedback).connect(echo).connect(music)

    return { master, filter, pad, bass, notes, effects }
  }

  private schedule(): void {
    const now = this.context.currentTime
    this.mix?.effects.schedule(now + EFFECTS_AHEAD_SECONDS)
    const until = now + SCHEDULE_AHEAD_SECONDS
    const chords = THEME_SOUNDS[this.theme].chords
    while (this.nextChordAt < until) {
      this.playChord(chords[this.chordIndex % chords.length], this.nextChordAt)
      this.chordIndex++
      this.nextChordAt += CHORD_SECONDS
    }
  }

  // Each note swells in, holds for the chord, then fades under the next one
  private sustain(
    source: OscillatorNode,
    output: AudioNode,
    peak: number,
    attack: number,
    start: number,
  ): void {
    const end = start + CHORD_SECONDS + RELEASE_SECONDS
    const envelope = this.context.createGain()
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(peak, start + attack)
    envelope.gain.setValueAtTime(peak, start + CHORD_SECONDS)
    envelope.gain.linearRampToValueAtTime(0, end)
    this.track(source, envelope, output, start, end)
  }

  private track(
    source: OscillatorNode,
    envelope: GainNode,
    output: AudioNode,
    start: number,
    end: number,
  ): void {
    source.connect(envelope).connect(output)
    this.sources.add(source)
    source.onended = () => {
      this.sources.delete(source)
      this.fading.delete(source)
      source.disconnect()
      envelope.disconnect()
    }
    source.start(start)
    source.stop(end)
  }

  private playChord(chord: number[], start: number): void {
    const mix = this.mix
    if (!mix) return
    const context = this.context

    // Two slightly detuned saws per note make a wide, warm pad
    for (const note of chord) {
      for (const detune of [-6, 6]) {
        const voice = context.createOscillator()
        voice.type = 'sawtooth'
        voice.frequency.value = frequency(note)
        voice.detune.value = detune
        this.sustain(voice, mix.pad, 0.035, 3, start)
      }
    }

    const bass = context.createOscillator()
    bass.frequency.value = frequency(chord[0] - 12)
    this.sustain(bass, mix.bass, 0.22, 2, start)

    // A few plucks at relaxed, slightly random times, so it never repeats
    for (let beat = 0; beat < 4; beat++) {
      if (Math.random() < 0.3) continue
      const at = start + 0.5 + beat * 2 + Math.random() * 0.6
      const pluck = context.createOscillator()
      pluck.type = 'triangle'
      pluck.frequency.value = frequency(
        chord[Math.floor(Math.random() * chord.length)] + 12,
      )
      const envelope = context.createGain()
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(0.08, at + 0.03)
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + 2.5)
      this.track(pluck, envelope, mix.notes, at, at + 2.6)
    }
  }
}
