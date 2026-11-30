import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GUEST_SESSION_ID,
  type ActiveSession,
} from '../../models/activeSession'
import type { Theme } from '../../models/session'
import { ApiError, getSessionById } from '../apis/sessions'
import {
  loadActiveSession,
  storeActiveSession,
} from '../lib/activeSessionStorage'
import errorMessage from '../lib/errorMessage'
import {
  advanceSession,
  freezeSession,
  startNextFocus,
  startSession,
  togglePause,
} from '../lib/timer'
import useAccessToken from './useAccessToken'
import useClock from './useClock'
import { useAddSession } from './useSessionMutations'
import useSaveProgress from './useSaveProgress'
import type { Notify } from './useToast'

interface Options {
  notify: Notify
  onRestore: (theme: Theme) => void
}

// Owns the running session.
//
// Pseudocode:
//   on page load -> wait until Auth0 knows whether someone is signed in
//                -> guest: nothing to restore (their timer is never saved)
//                -> signed in: look for a session saved in localStorage,
//                   and if the server says it is still unfinished, restore it
//   every tick   -> if the current phase has ended, move to the next phase
//                   and save progress
//   start        -> signed in: POST a new session, then start the countdown
//                -> guest: start the countdown straight away (nothing saved)
//   pause        -> pause or resume, and save progress
//   next focus   -> start another focus interval after a break
//   finish       -> stop the clock, save with an end time, clear the session
//
// A signed-in user's session is mirrored to localStorage so a reload can
// pick it back up. A guest's session is never saved anywhere.
export default function useActiveSession({ notify, onRestore }: Options) {
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [isRestoring, setIsRestoring] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  // Refs give the latest values to timers and async code without re-renders
  const sessionRef = useRef<ActiveSession | null>(null)
  const isBusyRef = useRef(false)
  const addSession = useAddSession()
  const saveProgress = useSaveProgress()
  const { getToken, isReady, isSignedIn } = useAccessToken()

  const updateSession = useCallback(
    (next: ActiveSession | null) => {
      sessionRef.current = next
      setSession(next)
      try {
        storeActiveSession(next?.id === GUEST_SESSION_ID ? null : next)
      } catch {
        notify('Session recovery is unavailable in this browser.')
      }
    },
    [notify],
  )

  function setBusy(value: boolean) {
    isBusyRef.current = value
    setIsBusy(value)
  }

  // Restore an unfinished session after a reload
  useEffect(() => {
    // Asking before Auth0 has loaded would send no token for a signed-in user
    if (!isReady) return
    let isCancelled = false
    async function restore() {
      const saved = loadActiveSession()
      try {
        // A guest has nothing saved to restore. Leave any signed-in session
        // in storage alone, so it comes back if they sign in again.
        if (!isSignedIn) return
        if (!saved) return updateSession(null)
        const record = await getSessionById(saved.id, await getToken())
        if (isCancelled) return
        if (record.ended_at) return updateSession(null)
        updateSession(saved)
        onRestore(record.theme)
        notify('Welcome back. Your session has been restored.')
      } catch (error) {
        if (isCancelled) return
        if (error instanceof ApiError && error.status === 404) {
          updateSession(null)
        } else {
          // Keep the saved session so a reload can retry when the server is back
          notify(
            'Your session could not be restored. Check the server and reload to retry.',
          )
        }
      } finally {
        if (!isCancelled) setIsRestoring(false)
      }
    }
    void restore()
    return () => {
      isCancelled = true
    }
  }, [notify, onRestore, updateSession, getToken, isReady, isSignedIn])

  const { now, setNow } = useClock((timestamp) => {
    const current = sessionRef.current
    if (!current || isBusyRef.current) return
    const next = advanceSession(current, timestamp)
    if (next === current) return
    updateSession(next)
    saveProgress(next).catch((error) => notify(errorMessage(error)))
  })

  async function start(
    focus: number,
    rest: number,
    theme: Theme,
  ): Promise<boolean> {
    if (isBusyRef.current || isRestoring) return false
    if (!isSignedIn) {
      updateSession(startSession(GUEST_SESSION_ID, focus, rest))
      return true
    }
    setBusy(true)
    try {
      const record = await addSession.mutateAsync({
        focus_minutes: focus,
        break_minutes: rest,
        theme,
      })
      updateSession(startSession(record.id, focus, rest))
      return true
    } catch (error) {
      notify(errorMessage(error))
      return false
    } finally {
      setBusy(false)
    }
  }

  function pause() {
    const current = sessionRef.current
    if (!current || isBusyRef.current) return
    // Use the same timestamp for the new deadline and the rendered clock.
    // A stale clock value after resuming would briefly move the guide backwards.
    const timestamp = Date.now()
    const next = togglePause(current, timestamp)
    setNow(timestamp)
    updateSession(next)
    saveProgress(next).catch((error) => notify(errorMessage(error)))
  }

  function continueSession() {
    const current = sessionRef.current
    if (!current || isBusyRef.current) return
    updateSession(startNextFocus(current))
  }

  async function finish() {
    const current = sessionRef.current
    if (!current || isBusyRef.current) return
    setBusy(true)
    const frozen = freezeSession(current)
    updateSession(frozen)
    try {
      await saveProgress(frozen, true)
      updateSession(null)
      notify(
        frozen.id === GUEST_SESSION_ID
          ? 'A little progress. A little more space. Sign in to keep your flows.'
          : 'A little progress. A little more space. Session saved.',
      )
      requestAnimationFrame(() => document.getElementById('start')?.focus())
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return {
    session,
    now,
    isRestoring,
    isBusy,
    start,
    pause,
    continueSession,
    finish,
  }
}
