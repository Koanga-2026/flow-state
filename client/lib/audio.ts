// Plays the session music and the end-of-interval chime.
//
// Pseudocode:
//   - One <audio> player is reused for the whole visit. Browsers only let
//     audio start after a click, and reusing the player keeps that
//     permission for later phases.
//   - Track URLs come from the VITE_FOCUS_TRACK_URL and
//     VITE_BREAK_TRACK_URL env vars (the files are hosted on Cloudflare R2).
//   - playFocus / playBreak: switch track only if it changed (so resuming
//     continues where it left off), then play on a loop.
//   - chime: three short rising notes made with the Web Audio API.
//   - If audio is unavailable or no URL is set, the timer still works
//     silently.

// Read at play time, not on import, so tests can stub the env vars
function trackUrl(track: 'focus' | 'break'): string | undefined {
  return track === 'focus'
    ? import.meta.env.VITE_FOCUS_TRACK_URL
    : import.meta.env.VITE_BREAK_TRACK_URL
}

export class SessionAudio {
  private context?: AudioContext
  private player?: HTMLAudioElement
  private track?: 'focus' | 'break'

  getPlayer(): HTMLAudioElement {
    this.player ??= new Audio()
    this.player.controls = false
    return this.player
  }

  private async play(track: 'focus' | 'break'): Promise<void> {
    const url = trackUrl(track)
    if (!url) return
    this.player = this.getPlayer()
    this.player.loop = true
    this.player.preload = 'metadata'
    this.player.volume = 0.5
    if (this.track !== track) {
      this.player.src = url
      this.track = track
    }
    if (!this.player.paused) return
    try {
      await this.player.play()
    } catch (error) {
      // Switching phases or pausing can cancel an in-flight playback request.
      if (error instanceof Error && error.name === 'AbortError') return
      throw error
    }
  }

  playFocus(): Promise<void> {
    return this.play('focus')
  }
  playBreak(): Promise<void> {
    return this.play('break')
  }

  resetTracks(): void {
    this.stop()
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
