import { BREATH_CYCLE_SECONDS } from './breathing'
import { FocusMusic } from './focusMusic'

// Plays the session music and the end-of-interval chime.
//
// Pseudocode:
//   - One <audio> player, reused for the whole visit, plays break music or
//     a flow's own music. Browsers only let audio start after a click, and
//     reusing the player keeps that permission for later phases.
//   - Focus music made in the browser does not use that player, so the
//     click that starts focus also starts the player silently and pauses it
//     (primeBreakMusic). Without that, phones block the break music when the
//     timer reaches the break on its own.
//   - Focus plays brain.fm-style music made in the browser, with the
//     theme's quiet sound effect under it (FocusMusic). A flow's own music,
//     if it has some, replaces both.
//   - Breaks play the same music for every theme, from the
//     VITE_BREAK_TRACK_URL env var (the file is hosted on Cloudflare R2).
//   - playFocus / playBreak: switch track only if it changed (so resuming
//     continues where it left off), then play on a loop.
//   - chime: three short rising notes made with the Web Audio API.
//   - tick: one quiet, short note for each of the last ten seconds.
//   - During the final 20 focus seconds, lower volume in proportion to time left.
//     The session clock drives the fade, so pausing also freezes the fade.
//   - If audio is unavailable or no URL is set, the timer still works silently.
import type { Theme } from '../../models/session'

const MUSIC_VOLUME = 0.5
const FOCUS_FADE_SECONDS = 20

// Read at play time, not on import, so tests can stub the env var.
function breakTrackUrl(): string | undefined {
  return import.meta.env.VITE_BREAK_TRACK_URL
}

// One <audio> element that loops whatever it is given
class LoopingTrack {
  private player?: HTMLAudioElement
  private url?: string
  private pending?: Promise<void>
  private isUnlocked = false
  private isPriming = false

  play(url: string | undefined, volume: number): Promise<void> {
    this.isPriming = false
    if (!url) {
      // Nothing to play (yet), so don't leave the last sound running
      this.pause()
      return Promise.resolve()
    }
    this.player ??= new Audio()
    this.player.controls = false
    this.player.loop = true
    this.player.preload = 'metadata'
    this.player.volume = volume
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
      .then(() => {
        this.isUnlocked = true
      })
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

  // Called inside a click: a muted play and pause lets phones play this
  // player later without a click. Skipped once it has played, or while
  // it is already playing for this click.
  prime(url: string | undefined): void {
    if (!url || this.isUnlocked || (this.player && !this.player.paused)) return
    this.player ??= new Audio()
    this.player.preload = 'metadata'
    if (this.url !== url) {
      this.player.src = url
      this.url = url
      this.pending = undefined
    }
    const player = this.player
    player.muted = true
    this.isPriming = true
    player
      .play()
      .then(() => {
        this.isUnlocked = true
        // A real play may have started meanwhile; only stop the silent one
        if (this.isPriming) player.pause()
      })
      .catch(() => {
        /* The break will ask for a click instead, as before. */
      })
      .finally(() => {
        player.muted = false
        this.isPriming = false
      })
  }

  setVolume(volume: number): void {
    if (this.player) this.player.volume = volume
  }

  pause(): void {
    // A silent readying play pauses itself; stopping it early would cancel
    // it before the phone counts the click
    if (this.isPriming) return
    this.player?.pause()
    this.pending = undefined
  }

  rewind(): void {
    if (this.player) this.player.currentTime = 0
  }
}

export class SessionAudio {
  private context?: AudioContext
  private music = new LoopingTrack()
  private focusMusic?: FocusMusic
  private phase?: 'focus' | 'break'
  private theme: Theme = 'lofi'
  private ownTrackUrl?: string
  private breath?: AudioBufferSourceNode
  private breathBuffer?: Promise<AudioBuffer>
  private breathRequest = 0
  private breathElapsed: number | null = null
  private breathClock = 0
  private breathAnchor = 0
  private fadeLevel = 1

  // Set before a session starts, so the click can play the right sound
  setAtmosphere(theme: Theme): void {
    this.theme = theme
    this.focusMusic?.setTheme(theme)
  }

  // Set before a session starts too: a flow's own music, or none
  setOwnTrack(url?: string): void {
    this.ownTrackUrl = url
  }

  playFocus(): Promise<void> {
    this.phase = 'focus'
    if (this.ownTrackUrl) {
      this.focusMusic?.stop()
      return this.music.play(this.ownTrackUrl, MUSIC_VOLUME * this.fadeLevel)
    }
    this.music.pause()
    return this.startFocusMusic()
  }

  playBreak(): Promise<void> {
    this.phase = 'break'
    this.focusMusic?.stop()
    return this.music.play(breakTrackUrl(), MUSIC_VOLUME)
  }

  // Called from a click, after playFocus or playBreak
  primeBreakMusic(): void {
    this.music.prime(breakTrackUrl())
  }

  private startFocusMusic(): Promise<void> {
    try {
      const context = this.unlock()
      // After a page reload there has been no click yet, so the browser
      // keeps Web Audio paused. Say so, so the person knows to press Resume.
      if (
        context.state === 'suspended' &&
        navigator.userActivation?.isActive === false
      ) {
        throw new DOMException('Audio needs a click first', 'NotAllowedError')
      }
      this.focusMusic ??= new FocusMusic(context)
      this.focusMusic.setTheme(this.theme)
      this.focusMusic.setLevel(this.fadeLevel)
      this.focusMusic.start()
      return Promise.resolve()
    } catch (error) {
      return Promise.reject(error)
    }
  }

  setFocusTimeRemaining(seconds: number): void {
    const level = Math.max(0, Math.min(1, seconds / FOCUS_FADE_SECONDS))
    this.fadeLevel = level
    if (this.phase !== 'focus') return
    if (this.ownTrackUrl) {
      this.music.setVolume(MUSIC_VOLUME * level)
      return
    }
    this.focusMusic?.setLevel(level)
  }

  resetTracks(): void {
    this.stop()
    this.fadeLevel = 1
    this.music.rewind()
  }

  unlock(): AudioContext {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioContextClass)
      throw new Error('Audio is unavailable in this browser.')
    // iPhones mute Web Audio (ticks, chimes) on silent mode but still play
    // <audio> music, so the break track played while its countdown was silent.
    // "playback" makes all of it act like music, the way a person expects.
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string }
    }
    if (audioSession) audioSession.type = 'playback'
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
    this.music.pause()
    this.focusMusic?.stop()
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
