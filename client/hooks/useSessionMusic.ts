import { useCallback, useEffect, useRef, useState } from 'react'
import type { ActiveSession, Phase } from '../../models/activeSession'
import type { Theme } from '../../models/session'
import { SessionAudio } from '../lib/audio'
import { remainingSeconds } from '../lib/timer'
import type { Notify } from './useToast'

interface FocusSound {
  theme: Theme
  ownTrackUrl?: string
}

function playbackMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'NotAllowedError') {
    return 'Your browser blocked automatic music. Resume or start a focus interval to retry.'
  }
  if (error instanceof Error && error.name === 'NotSupportedError') {
    return 'The music could not load.'
  }
  return `Music could not start: ${error instanceof Error ? error.message : String(error)}.`
}

// Pseudocode:
//   - While a session runs and sound is on: focus music with the
//     atmosphere's quiet sound effect (café / rain / waves / crickets)
//     under it, meditation music during breaks. No session or sound off:
//     silence.
//   - A flow's own music replaces the focus sound, on a loop.
//   - When a focus or break ends on its own: play a chime.
//   - Use the exact time left to fade focus music over its final 20 seconds.
//     Pausing freezes the fade; break music and the next focus use normal volume.
//   - Tick once per second during the last ten seconds of focus or break.
//   - Paused, ready, or sound off: stop music and keep countdown cues silent.
//   - Browsers only allow audio to start from a click, so the start,
//     next-focus and resume buttons call playFromClick directly. That click
//     also readies the break player, so the break can start on its own.
//   - If music cannot play, turn sound off and say why. The next of those
//     clicks turns it on again.
//   - The mute button silences everything for the rest of the session, and
//     its next click plays again. A new session starts with sound.
export default function useSessionMusic(
  session: ActiveSession | null,
  notify: Notify,
  now: number,
  theme: Theme = 'lofi',
  ownTrackUrl?: string,
) {
  const [isSoundOn, setIsSoundOn] = useState(true)
  const [isMuted, setIsMuted] = useState(false)
  const isAudible = isSoundOn && !isMuted
  const audioRef = useRef<SessionAudio | null>(null)
  audioRef.current ??= new SessionAudio()
  const audio = audioRef.current
  const timeRemaining = session ? remainingSeconds(session, now) : 0

  const playFromClick = useCallback(
    (phase: Phase) => {
      setIsSoundOn(true)
      try {
        audio.unlock()
      } catch {
        // Music can still play without chimes
      }
      const playback = phase === 'focus' ? audio.playFocus() : audio.playBreak()
      // Focus music doesn't use the break player, so let this click enable it
      audio.primeBreakMusic()
      void playback.catch((error: unknown) => {
        setIsSoundOn(false)
        notify(playbackMessage(error))
      })
    },
    [audio, notify],
  )

  // Before the play effect below, so it always plays the current atmosphere
  useEffect(() => {
    audio.setAtmosphere(theme)
    audio.setOwnTrack(ownTrackUrl)
  }, [audio, theme, ownTrackUrl])

  // Keep the music in step with the session phase
  const sessionId = session?.id
  const phase = session?.phase
  const paused = session?.paused
  useEffect(() => {
    if (phase === 'focus') audio.setFocusTimeRemaining(timeRemaining)
  }, [audio, phase, timeRemaining])

  useEffect(() => {
    let isCancelled = false
    async function play() {
      if (!isAudible || !phase || phase === 'ready' || paused) {
        audio.stop()
        return
      }
      try {
        if (phase === 'focus') await audio.playFocus()
        else await audio.playBreak()
      } catch (error) {
        if (!isCancelled) {
          setIsSoundOn(false)
          notify(playbackMessage(error))
        }
      }
    }
    void play()
    return () => {
      isCancelled = true
    }
  }, [audio, isAudible, sessionId, phase, paused, notify, theme, ownTrackUrl])

  // The session clock also drives breath sounds, including pause/resume offsets.
  const restMinutes = session?.rest ?? 0
  useEffect(() => {
    const isGuidedBreathing =
      phase === 'break' && !paused && isAudible && timeRemaining > 10
    audio.setBreathingTime(
      isGuidedBreathing ? Math.max(0, restMinutes * 60 - timeRemaining) : null,
    )
  }, [audio, sessionId, phase, paused, isAudible, restMinutes, timeRemaining])

  // Chime when the timer moves the same session into a break or ready
  const previous = useRef<{ id?: number; phase?: Phase }>({})
  useEffect(() => {
    const changedOnItsOwn =
      previous.current.id === sessionId &&
      previous.current.phase !== phase &&
      (phase === 'break' || phase === 'ready')
    if (changedOnItsOwn && isAudible) audio.chime()
    previous.current = { id: sessionId, phase }
  }, [audio, sessionId, phase, isAudible])

  const seconds = session ? Math.ceil(remainingSeconds(session, now)) : 0
  const lastTick = useRef('')
  useEffect(() => {
    if (
      sessionId === undefined ||
      !phase ||
      phase === 'ready' ||
      paused ||
      !isAudible ||
      seconds < 1 ||
      seconds > 10
    )
      return
    const key = `${sessionId}:${phase}:${seconds}`
    if (lastTick.current === key) return
    lastTick.current = key
    audio.tick()
  }, [audio, sessionId, phase, paused, isAudible, seconds])

  useEffect(() => () => audio.stop(), [audio])

  // Called from the click that starts a session, before it is saved. The
  // sound is passed in because a flow's only reaches this hook's arguments
  // after the click, which is too late for the browser.
  function startFresh(sound: FocusSound) {
    setIsMuted(false)
    audio.setAtmosphere(sound.theme)
    audio.setOwnTrack(sound.ownTrackUrl)
    audio.resetTracks()
    playFromClick('focus')
  }

  // Called from the numbered "Start interval" click
  function playNextFocus() {
    audio.setFocusTimeRemaining((session?.focus ?? 25) * 60)
    if (!isMuted) playFromClick('focus')
  }

  // Called from the mute button and the M key, so unmuting is a click or key
  // press the browser lets play sound
  function toggleMute() {
    setIsMuted(!isMuted)
    if (isMuted && session && session.phase !== 'ready' && !session.paused)
      playFromClick(session.phase)
  }

  return {
    isSoundOn,
    isMuted,
    toggleMute,
    startFresh,
    playNextFocus,
    resumeFromClick: () => {
      if (!isMuted && session?.paused && session.phase !== 'ready')
        playFromClick(session.phase)
    },
    stop: () => audio.stop(),
  }
}
