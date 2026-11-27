// Plays the session music and the end-of-interval chime.
//
// Pseudocode:
//   - One <audio> player is reused for the whole visit. Browsers only let
//     audio start after a click, and reusing the player keeps that
//     permission for later phases.
//   - Track URLs come from the VITE_FOCUS_TRACK_URL and
//     VITE_BREAK_TRACK_URL env vars (the files are hosted on Cloudflare R2).
//   - Focus depends on the atmosphere: lofi plays the lofi track with a soft
//     brown noise under it (see brownNoise.ts); the nature themes play only
//     their nature sound (rain, waves, crickets). Breaks are the same for all.
//   - playFocus / playBreak: switch track only if it changed (so resuming
//     continues where it left off), then play on a loop.
//   - chime: three short rising notes made with the Web Audio API.
//   - tick: one quiet, short note for each of the last ten seconds.
//   - During the final 20 focus seconds, lower volume in proportion to time left.
//     The session clock drives the fade, so pausing also freezes the fade.
//   - If audio is unavailable or no URL is set, the timer still works silently.
import type { Theme } from '../../models/session'
import { BrownNoise } from './brownNoise'

const MUSIC_VOLUME = 0.5
// Nature recordings are much quieter than music, so they play at full volume
const NATURE_VOLUME = 1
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
  private pending?: Promise<void>
  private fadeLevel = 1
  private noise = new BrownNoise()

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

  private focusVolume(): number {
    const full = this.theme === 'lofi' ? MUSIC_VOLUME : NATURE_VOLUME
    return full * this.fadeLevel
  }

  private urlFor(track: 'focus' | 'break'): string | undefined {
    if (track === 'focus' && this.theme !== 'lofi') return this.ambienceUrl
    return trackUrl(track)
  }

  private play(track: 'focus' | 'break'): Promise<void> {
    if (track === 'focus' && this.theme === 'lofi') this.startNoise()
    else this.noise.stop()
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
    this.noise.setLevel(level)
    if (this.player && this.track === 'focus')
      this.player.volume = this.focusVolume()
  }

  resetTracks(): void {
    this.stop()
    this.fadeLevel = 1
    this.noise.setLevel(1)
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

  stop(): void {
    this.player?.pause()
    this.noise.stop()
    this.pending = undefined
  }

  private startNoise(): void {
    try {
      this.noise.start(this.unlock())
    } catch {
      /* Music still plays when the Web Audio API is unavailable. */
    }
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
