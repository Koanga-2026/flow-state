import { BREATH_CYCLE_SECONDS } from './breathing'

// Plays the session music and the end-of-interval chime.
//
// Pseudocode:
//   - One <audio> player is reused for the whole visit. Browsers only let
//     audio start after a click, and reusing the player keeps that
//     permission for later phases.
//   - Track URLs come from the VITE_FOCUS_TRACK_URL and
//     VITE_BREAK_TRACK_URL env vars (the files are hosted on Cloudflare R2).
//   - Focus depends on the atmosphere: lofi plays only the lofi track; the
//     nature themes play only their nature sound (rain, waves, crickets).
//     A flow's own music, if it has some, plays instead of either.
//     Breaks are the same for all.
//   - playFocus / playBreak: switch track only if it changed (so resuming
//     continues where it left off), then play on a loop.
//   - chime: three short rising notes made with the Web Audio API.
//   - tick: one quiet, short note for each of the last ten seconds.
//   - During the final 20 focus seconds, lower volume in proportion to time left.
//     The session clock drives the fade, so pausing also freezes the fade.
//   - If audio is unavailable or no URL is set, the timer still works silently.
import type { Theme } from '../../models/session'

const MUSIC_VOLUME = 0.5
const FOCUS_VOLUMES: Record<Theme, number> = {
  lofi: MUSIC_VOLUME,
  forest: 0.85,
  ocean: 1,
  dusk: 1,
}
const FOCUS_FADE_SECONDS = 20

// Read at play time, not on import, so tests can stub the env vars.
function trackUrl(track: 'focus' | 'break'): string | undefined {
  return track === 'focus'
    ? import.meta.env.VITE_FOCUS_TRACK_URL
    : import.meta.env.VITE_BREAK_TRACK_URL
}

export class SessionAudio {
  private context?: AudioContext
  private player?: HTMLAudioElement
  private track?: 'focus' | 'break'
  private url?: string
  private theme: Theme = 'lofi'
  private ambienceUrl?: string
  private ownTrackUrl?: string
  private pending?: Promise<void>
  private breath?: AudioBufferSourceNode
  private breathBuffer?: Promise<AudioBuffer>
  private breathRequest = 0
  private breathElapsed: number | null = null
  private breathClock = 0
  private breathAnchor = 0
  private fadeLevel = 1

  getPlayer(): HTMLAudioElement {
    this.player ??= new Audio()
    this.player.controls = false
    return this.player
  }

  // Set before a session starts, so the click can play the right sound
  setAtmosphere(theme: Theme, ambienceUrl?: string): void {
    this.theme = theme
    this.ambienceUrl = ambienceUrl
  }

  // Set before a session starts too: a flow's own music, or none
  setOwnTrack(url?: string): void {
    this.ownTrackUrl = url
  }

  private focusVolume(): number {
    const volume = this.ownTrackUrl ? MUSIC_VOLUME : FOCUS_VOLUMES[this.theme]
    return volume * this.fadeLevel
  }

  private urlFor(track: 'focus' | 'break'): string | undefined {
    if (track === 'focus' && this.ownTrackUrl) return this.ownTrackUrl
    if (track === 'focus' && this.theme !== 'lofi') return this.ambienceUrl
    return trackUrl(track)
  }

  private play(track: 'focus' | 'break'): Promise<void> {
    const url = this.urlFor(track)
    if (!url) {
      // Nothing to play (yet), so don't leave the last sound running
      this.player?.pause()
      return Promise.resolve()
    }
    this.player = this.getPlayer()
    this.player.loop = true
    this.player.preload = 'metadata'
    this.player.volume = track === 'focus' ? this.focusVolume() : MUSIC_VOLUME
    this.track = track
    if (this.url !== url) {
      this.player.src = url
      this.url = url
      this.pending = undefined
    } else if (this.player.error) {
      // A failed media element needs to reload before another play attempt.
      this.player.load()
      this.pending = undefined
    }
    if (this.pending) return this.pending
    if (!this.player.paused) return Promise.resolve()
    const playback = this.player
      .play()
      .catch((error: unknown) => {
        // Switching phases or pausing can cancel an in-flight playback request.
        if (error instanceof Error && error.name === 'AbortError') return
        throw error
      })
      .finally(() => {
        if (this.pending === playback) this.pending = undefined
      })
    this.pending = playback
    return playback
  }

  playFocus(): Promise<void> {
    return this.play('focus')
  }
  playBreak(): Promise<void> {
    return this.play('break')
  }

  setFocusTimeRemaining(seconds: number): void {
    const level = Math.max(0, Math.min(1, seconds / FOCUS_FADE_SECONDS))
    this.fadeLevel = level
    if (this.player && this.track === 'focus')
      this.player.volume = this.focusVolume()
  }

  resetTracks(): void {
    this.stop()
    this.fadeLevel = 1
    if (this.player) this.player.currentTime = 0
  }

  unlock(): AudioContext {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioContextClass)
      throw new Error('Audio is unavailable in this browser.')
    this.context ??= new AudioContextClass()
    void this.context.resume().catch(() => {})
    return this.context
  }

  // Natural-speed breaths cue each four-second side, with silence during holds.
  setBreathingTime(elapsed: number | null): void {
    if (elapsed === null) {
      this.stopBreathing()
      return
    }
    try {
      const context = this.unlock()
      this.breathElapsed = elapsed
      this.breathClock = context.currentTime
      if (this.breath) {
        if (Math.abs(context.currentTime - this.breathAnchor - elapsed) < 0.3)
          return
        this.stopBreathing()
        this.breathElapsed = elapsed
      }
      this.breathBuffer ??= fetch(
        '/audio/guided-breathing-square.mp3?v=natural-1',
      )
        .then((response) => {
          if (!response.ok) throw new Error('Breathing recording unavailable')
          return response.arrayBuffer()
        })
        .then((data) => context.decodeAudioData(data))
        .catch((error: unknown) => {
          this.breathBuffer = undefined
          throw error
        })
      const request = ++this.breathRequest
      void this.breathBuffer
        .then((buffer) => {
          if (request !== this.breathRequest || this.breathElapsed === null)
            return
          const position =
            this.breathElapsed + context.currentTime - this.breathClock
          const source = context.createBufferSource()
          const gain = context.createGain()
          source.buffer = buffer
          source.loop = true
          source.loopEnd = BREATH_CYCLE_SECONDS
          gain.gain.value = 0.8
          source.connect(gain).connect(context.destination)
          source.onended = () => {
            source.disconnect()
            gain.disconnect()
          }
          this.breath = source
          this.breathAnchor = context.currentTime - position
          source.start(context.currentTime, position % BREATH_CYCLE_SECONDS)
        })
        .catch(() => {
          /* The visual guide still works when the recording cannot play. */
        })
    } catch {
      /* The visual guide still works when Web Audio is unavailable. */
    }
  }

  private stopBreathing(): void {
    this.breathRequest++
    this.breathElapsed = null
    this.breath?.stop()
    this.breath = undefined
  }

  stop(): void {
    this.stopBreathing()
    this.player?.pause()
    this.pending = undefined
  }

  tick(): void {
    try {
      const context = this.unlock()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const when = context.currentTime
      oscillator.frequency.value = 880
      gain.gain.setValueAtTime(0.035, when)
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.06)
      oscillator.connect(gain).connect(context.destination)
      oscillator.onended = () => {
        oscillator.disconnect()
        gain.disconnect()
      }
      oscillator.start(when)
      oscillator.stop(when + 0.07)
    } catch {
      /* Countdown still works when audio is unavailable. */
    }
  }

  chime(): void {
    try {
      const context = this.unlock()
      const frequencies = [523.25, 659.25, 783.99]
      frequencies.forEach((frequency, index) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const when = context.currentTime + index * 0.16
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(0, when)
        gain.gain.linearRampToValueAtTime(0.12, when + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, when + 1.6)
        oscillator.connect(gain).connect(context.destination)
        oscillator.onended = () => {
          oscillator.disconnect()
          gain.disconnect()
        }
        oscillator.start(when)
        oscillator.stop(when + 1.7)
      })
    } catch {
      /* Timers still work when audio is unavailable. */
    }
  }
}
