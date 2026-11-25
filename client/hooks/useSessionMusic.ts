import { useCallback, useEffect, useRef, useState } from 'react'
import type { ActiveSession, Phase } from '../../models/activeSession'
import { SessionAudio } from '../lib/audio'
import type { Notify } from './useToast'

// Pseudocode:
//   - While a session runs and sound is on: lo-fi during focus,
//     meditation music during breaks. No session or sound off: silence.
//   - When a focus or break ends on its own: play a chime.
//   - Browsers only allow audio to start from a click, so the start,
//     next-focus and sound buttons call playFromClick directly.
//   - If music cannot play, turn sound off and say why.
export default function useSessionMusic(
  session: ActiveSession | null,
  notify: Notify,
) {
  const [isSoundOn, setIsSoundOn] = useState(true)
  const audioRef = useRef<SessionAudio | null>(null)
  audioRef.current ??= new SessionAudio()
  const audio = audioRef.current

  const playFromClick = useCallback(
    (phase: Phase) => {
      try {
        audio.unlock()
      } catch {
        // Music can still play without chimes
      }
      const playback = phase === 'focus' ? audio.playFocus() : audio.playBreak()
      void playback.catch(() => {
        setIsSoundOn(false)
        notify(
          'Could not play music. Check the audio file is available, then select Sound on.',
        )
      })
    },
    [audio, notify],
  )

  // Keep the music in step with the session phase
  const sessionId = session?.id
  const phase = session?.phase
  useEffect(() => {
    let isCancelled = false
    async function play() {
      if (!isSoundOn || !phase) {
        audio.stop()
        return
      }
      try {
        if (phase === 'focus') await audio.playFocus()
        else await audio.playBreak()
      } catch {
        if (!isCancelled) {
          setIsSoundOn(false)
          notify('Music could not start. Select Sound on to try again.')
        }
      }
    }
    void play()
    return () => {
      isCancelled = true
    }
  }, [audio, isSoundOn, sessionId, phase, notify])

  // Chime when the timer moves the same session into a break or ready
  const previous = useRef<{ id?: number; phase?: Phase }>({})
  useEffect(() => {
    const changedOnItsOwn =
      previous.current.id === sessionId &&
      previous.current.phase !== phase &&
      (phase === 'break' || phase === 'ready')
    if (changedOnItsOwn) audio.chime()
    previous.current = { id: sessionId, phase }
  }, [audio, sessionId, phase])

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

  // Called from the "Start next focus" click
  function playNextFocus() {
    if (isSoundOn) playFromClick('focus')
  }

  function toggleSound() {
    const isEnabled = !isSoundOn
    setIsSoundOn(isEnabled)
    if (isEnabled && session) playFromClick(session.phase)
    else if (!isEnabled) audio.stop()
  }

  return {
    isSoundOn,
    toggleSound,
    startFresh,
    playNextFocus,
    stop: () => audio.stop(),
  }
}
