import { useCallback, useEffect, useRef, useState } from 'react'
import type { ActiveSession, Phase } from '../../models/activeSession'
import type { Theme } from '../../models/session'
import { SessionAudio } from '../lib/audio'
import { remainingSeconds } from '../lib/timer'
import type { Notify } from './useToast'

function playbackMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'NotAllowedError') {
    return 'Your browser blocked automatic music. Select Sound on to allow playback.'
  }
  if (error instanceof Error && error.name === 'NotSupportedError') {
    return 'The music could not load. Open /audio/focus-lofi.mp3 to check the file, then reload this page.'
  }
  return `Music could not start: ${error instanceof Error ? error.message : String(error)}. Select Sound on to retry.`
}

// Pseudocode:
//   - While a session runs and sound is on: the atmosphere's focus sound
//     (lofi track, or rain / waves / crickets), meditation music during
//     breaks. No session or sound off: silence.
//   - When a focus or break ends on its own: play a chime.
//   - Use the exact time left to fade focus music over its final 20 seconds.
//     Pausing freezes the fade; break music and the next focus use normal volume.
//   - Tick once per second during the last ten seconds of focus or break.
//   - Paused, ready, or sound off: stop music and keep countdown cues silent.
//   - Browsers only allow audio to start from a click, so the start,
//     next-focus and sound buttons call playFromClick directly.
//   - If music cannot play, turn sound off and say why.
export default function useSessionMusic(
  session: ActiveSession | null,
  notify: Notify,
  now: number,
  theme: Theme = 'lofi',
  ambienceUrl?: string,
) {
  const [isSoundOn, setIsSoundOn] = useState(true)
  const audioRef = useRef<SessionAudio | null>(null)
  audioRef.current ??= new SessionAudio()
  const audio = audioRef.current
  const timeRemaining = session ? remainingSeconds(session, now) : 0

  const playFromClick = useCallback(
    (phase: Phase) => {
      try {
        audio.unlock()
      } catch {
        // Music can still play without chimes
      }
      const playback = phase === 'focus' ? audio.playFocus() : audio.playBreak()
      void playback.catch((error: unknown) => {
        setIsSoundOn(false)
        notify(playbackMessage(error))
      })
    },
    [audio, notify],
  )

  // Before the play effect below, so it always plays the current atmosphere
  useEffect(() => {
    audio.setAtmosphere(theme, ambienceUrl)
  }, [audio, theme, ambienceUrl])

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
      if (!isSoundOn || !phase || phase === 'ready' || paused) {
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
  }, [audio, isSoundOn, sessionId, phase, paused, notify, theme, ambienceUrl])

  // The session clock also drives breath sounds, including pause/resume offsets.
  const restMinutes = session?.rest ?? 0
  useEffect(() => {
    const isGuidedBreathing =
      phase === 'break' && !paused && isSoundOn && timeRemaining > 10
    audio.setBreathingTime(
      isGuidedBreathing ? Math.max(0, restMinutes * 60 - timeRemaining) : null,
    )
  }, [audio, sessionId, phase, paused, isSoundOn, restMinutes, timeRemaining])

  // Chime when the timer moves the same session into a break or ready
  const previous = useRef<{ id?: number; phase?: Phase }>({})
  useEffect(() => {
    const changedOnItsOwn =
      previous.current.id === sessionId &&
      previous.current.phase !== phase &&
      (phase === 'break' || phase === 'ready')
    if (changedOnItsOwn && isSoundOn) audio.chime()
    previous.current = { id: sessionId, phase }
  }, [audio, sessionId, phase, isSoundOn])

  const seconds = session ? Math.ceil(remainingSeconds(session, now)) : 0
  const lastTick = useRef('')
  useEffect(() => {
    if (
      !sessionId ||
      !phase ||
      phase === 'ready' ||
      paused ||
      !isSoundOn ||
      seconds < 1 ||
      seconds > 10
    )
      return
    const key = `${sessionId}:${phase}:${seconds}`
    if (lastTick.current === key) return
    lastTick.current = key
    audio.tick()
  }, [audio, sessionId, phase, paused, isSoundOn, seconds])

  useEffect(() => () => audio.stop(), [audio])

  // Called from the "Begin focus" click, before the session is saved
  function startFresh() {
    audio.resetTracks()
    try {
      audio.unlock()
    } catch {
      // Sound is optional
    }
    if (isSoundOn) playFromClick('focus')
  }

  // Called from the numbered "Continue to next interval" click
  function playNextFocus() {
    audio.setFocusTimeRemaining((session?.focus ?? 25) * 60)
    if (isSoundOn) playFromClick('focus')
  }

  function toggleSound() {
    const isEnabled = !isSoundOn
    setIsSoundOn(isEnabled)
    if (isEnabled && session && session.phase !== 'ready' && !session.paused)
      playFromClick(session.phase)
    else if (!isEnabled) audio.stop()
  }

  return {
    isSoundOn,
    toggleSound,
    startFresh,
    playNextFocus,
    resumeFromClick: () => {
      if (isSoundOn && session?.paused && session.phase !== 'ready')
        playFromClick(session.phase)
    },
    stop: () => audio.stop(),
  }
}
