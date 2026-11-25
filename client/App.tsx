import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage, sessionsApi } from './apis/sessions'
import { SessionAudio } from './lib/audio'
import { SetupForm } from './components/SetupForm'
import { SessionTimer } from './components/SessionTimer'
import { SessionHistory } from './components/SessionHistory'
import {
  advanceSession,
  formatTime,
  isActiveSession,
  remainingSeconds,
  SESSION_STORAGE_KEY,
} from './lib/timer'
import type { ActiveSession } from '../models/activeSession'
import type { Session, Theme } from '../models/session'

export default function App() {
  const [session, setSession] = useState<ActiveSession | null>(null)
  const sessionRef = useRef<ActiveSession | null>(null)
  const [theme, setTheme] = useState<Theme>('forest')
  const [soundOn, setSoundOn] = useState(true)
  const [history, setHistory] = useState<Session[]>([])
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState('')
  const saving = useRef(false)
  const audio = useRef(new SessionAudio())
  const toastTimeout = useRef<ReturnType<typeof setTimeout>>()

  const notify = useCallback((message: string) => {
    setToast(message)
    clearTimeout(toastTimeout.current)
    toastTimeout.current = setTimeout(() => setToast(''), 4500)
  }, [])

  const updateSession = useCallback(
    (next: ActiveSession | null) => {
      sessionRef.current = next
      setSession(next)
      try {
        if (next)
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next))
        else localStorage.removeItem(SESSION_STORAGE_KEY)
      } catch {
        notify('Session recovery is unavailable in this browser.')
      }
    },
    [notify],
  )

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await sessionsApi.list())
    } catch {
      notify(
        'Session history unavailable. Check that the local server is running.',
      )
    }
  }, [notify])

  // Serialize saves so a delayed pause update cannot overwrite a completed interval.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve())
  const saveSession = useCallback(
    (current: ActiveSession, finished = false) => {
      const next = saveQueue.current
        .catch(() => {})
        .then(() => sessionsApi.save(current, finished))
      saveQueue.current = next
      return next
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    async function restore() {
      try {
        const saved: unknown = JSON.parse(
          localStorage.getItem(SESSION_STORAGE_KEY) || 'null',
        )
        if (isActiveSession(saved)) {
          const record = await sessionsApi.get(saved.id)
          if (!cancelled && !record.ended_at) {
            updateSession(saved)
            setTheme(record.theme)
            notify('Welcome back. Your session has been restored.')
          } else if (!cancelled) updateSession(null)
        } else if (!cancelled) updateSession(null)
      } catch {
        // Retain recovery data when the server is temporarily unreachable.
        if (!cancelled)
          notify(
            'Your session could not be restored. Check the server and reload to retry.',
          )
      } finally {
        if (!cancelled) {
          setLoading(false)
          await loadHistory()
        }
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [loadHistory, notify, updateSession])

  useEffect(() => {
    function tick() {
      const timestamp = Date.now()
      setNow(timestamp)
      const current = sessionRef.current
      if (!current || saving.current) return
      const next = advanceSession(current, timestamp)
      if (next !== current) {
        updateSession(next)
        audio.current.chime()
        void saveSession(next)
          .then(loadHistory)
          .catch((error) => notify(errorMessage(error)))
      }
    }
    const interval = setInterval(tick, 250)
    const onVisible = () => {
      if (!document.hidden) tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loadHistory, notify, saveSession, updateSession])

  useEffect(() => {
    document.body.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    let cancelled = false
    async function play() {
      if (!soundOn || !session) {
        audio.current.stop()
        return
      }
      try {
        if (session.phase === 'focus') await audio.current.playFocus()
        else await audio.current.playBreak()
      } catch {
        if (!cancelled) {
          setSoundOn(false)
          notify('Music could not start. Select Sound on to try again.')
        }
      }
    }
    void play()
    return () => {
      cancelled = true
    }
  }, [soundOn, session?.id, session?.phase, notify])
  useEffect(
    () => () => {
      clearTimeout(toastTimeout.current)
      audio.current.stop()
    },
    [],
  )
  useEffect(() => {
    document.title = session
      ? `${formatTime(remainingSeconds(session, now))} · ${session.phase === 'break' ? 'Breathe' : session.phase === 'ready' ? 'Ready' : 'Focus'} — Flowstate`
      : 'Flowstate — Room to focus'
  }, [session, now])

  async function start(focus: number, rest: number) {
    if (saving.current || loading) return
    saving.current = true
    setBusy(true)
    audio.current.resetTracks()
    if (soundOn) playFromClick('focus')
    try {
      try {
        audio.current.unlock()
      } catch {
        /* Sound is optional. */
      }
      const record = await sessionsApi.create(focus, rest, theme)
      updateSession({
        id: record.id,
        focus,
        rest,
        phase: 'focus',
        deadline: Date.now() + focus * 60_000,
        paused: false,
        remaining: focus * 60,
        total: 0,
        intervals: 0,
      })
      await loadHistory()
    } catch (error) {
      audio.current.stop()
      notify(errorMessage(error))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  function pause() {
    const current = sessionRef.current
    if (!current || saving.current) return
    const next = current.paused
      ? {
          ...current,
          deadline: Date.now() + current.remaining * 1000,
          paused: false,
        }
      : { ...current, remaining: remainingSeconds(current), paused: true }
    updateSession(next)
    void saveSession(next).catch((error) => notify(errorMessage(error)))
  }

  async function finish() {
    const current = sessionRef.current
    if (!current || saving.current) return
    saving.current = true
    setBusy(true)
    const frozen = {
      ...current,
      remaining: remainingSeconds(current),
      paused: true,
    }
    updateSession(frozen)
    try {
      await saveSession(frozen, true)
      updateSession(null)
      await loadHistory()
      notify('A little progress. A little more space. Session saved.')
      requestAnimationFrame(() => document.getElementById('start')?.focus())
    } catch (error) {
      notify(errorMessage(error))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  function continueSession() {
    const current = sessionRef.current
    if (!current || saving.current) return
    if (soundOn) playFromClick('focus')
    updateSession({
      ...current,
      phase: 'focus',
      deadline: Date.now() + current.focus * 60_000,
      paused: false,
    })
  }

  async function deleteSession(id: number) {
    try {
      await sessionsApi.remove(id)
      await loadHistory()
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  function playFromClick(phase: ActiveSession['phase']) {
    try {
      audio.current.unlock()
    } catch {
      /* Music can play without chimes. */
    }
    const playback =
      phase === 'focus' ? audio.current.playFocus() : audio.current.playBreak()
    void playback.catch(() => {
      setSoundOn(false)
      notify(
        'Could not play music. Check the audio file is available, then select Sound on.',
      )
    })
  }

  function changeSound(enabled: boolean) {
    setSoundOn(enabled)
    const current = sessionRef.current
    if (enabled && current) playFromClick(current.phase)
    else if (!enabled) audio.current.stop()
  }

  return (
    <>
      <div className="landscape" aria-hidden="true">
        <div className="glow" />
        <div className="mountain far" />
        <div className="mountain middle" />
        <div className="mountain near" />
        <div className="mist" />
      </div>
      <header>
        <a href="/" className="brand" aria-label="Flowstate home">
          <span className="brand-mark">◒</span> flowstate
          <span className="brand-dot">.</span>
        </a>
        <span className="team">A LITTLE SPACE FOR YOUR MIND</span>
        <button
          id="sound"
          className="quiet"
          aria-pressed={soundOn}
          onClick={() => changeSound(!soundOn)}
        >
          {soundOn ? '◉ Sound on' : '◌ Sound off'}
        </button>
      </header>
      <main aria-busy={loading}>
        {session ? (
          <SessionTimer
            session={session}
            now={now}
            busy={busy}
            onPause={pause}
            onContinue={continueSession}
            onFinish={() => void finish()}
          />
        ) : (
          <SetupForm
            theme={theme}
            disabled={busy || loading}
            onThemeChange={setTheme}
            onStart={(focus, rest) => void start(focus, rest)}
          />
        )}
        <SessionHistory
          rows={history}
          activeId={session?.id}
          onDelete={deleteSession}
        />
      </main>
      <footer>
        <span>Made for a quieter kind of productivity.</span>
        <span>TEAM 2 / FLOWSTATE</span>
      </footer>
      <div id="toast" role="status" hidden={!toast}>
        {toast}
      </div>
    </>
  )
}
