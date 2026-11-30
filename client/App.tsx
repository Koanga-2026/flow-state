import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Theme } from '../models/session'
import Header from './components/Header'
import Home from './components/Home'
import Insights from './components/Insights'
import Landscape from './components/Landscape'
import SessionHistory from './components/SessionHistory'
import SessionTimer from './components/SessionTimer'
import Toast from './components/Toast'
import Welcome from './components/Welcome'
import useActiveSession from './hooks/useActiveSession'
import useAmbience from './hooks/useAmbience'
import useBodyTheme from './hooks/useBodyTheme'
import useDocumentTitle from './hooks/useDocumentTitle'
import useSessionMusic from './hooks/useSessionMusic'
import useToast from './hooks/useToast'
import useWelcome from './hooks/useWelcome'
import './styles/atmosphere.css'

// Pseudocode:
//   start of a visit   -> only the welcome screen, then the home page
//   no running session -> show the home screen with the start form
//   running session    -> show the timer
//   while idle         -> switch between setup, history, and insights by URL hash
//   always             -> header and toast
//   resume click       -> restart permitted audio, then resume the timer
//   active session     -> fade to the session scene and disable brand navigation
//
// The timer logic lives in useActiveSession and the music in
// useSessionMusic; App only wires them to the screens.
function subscribeToPage(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function getPage() {
  if (window.location.hash === '#history') return 'history'
  if (window.location.hash === '#rhythm') return 'rhythm'
  return 'home'
}

function App() {
  const page = useSyncExternalStore(subscribeToPage, getPage)
  const previousPage = useRef(page)
  const mainRef = useRef<HTMLElement>(null)
  const [theme, setTheme] = useState<Theme>('lofi')
  const { toast, notify } = useToast()
  const { welcome, enter, skip } = useWelcome()
  const active = useActiveSession({ notify, onRestore: setTheme })
  const ambienceUrl = useAmbience(theme)
  const music = useSessionMusic(
    active.session,
    notify,
    active.now,
    theme,
    ambienceUrl,
  )
  useBodyTheme(theme)
  useDocumentTitle(active.session, active.now, page)

  useEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page
    if (!active.session) mainRef.current?.focus()
  }, [page, active.session])

  // A session that was still running matters more than a welcome
  const isWelcoming = welcome === 'showing' && !active.session

  useEffect(() => {
    if (active.session && welcome === 'showing') skip()
  }, [active.session, welcome, skip])

  function handleEnter() {
    enter()
    if (page !== 'home') window.location.hash = 'home'
  }

  async function handleStart(focus: number, rest: number) {
    // Music must start inside the click, before waiting for the server
    music.startFresh()
    const isStarted = await active.start(focus, rest, theme)
    if (!isStarted) music.stop()
  }

  function handleContinue() {
    music.playNextFocus()
    active.continueSession()
  }

  return (
    <div className="app-shell" data-session-active={!!active.session}>
      {!isWelcoming && (
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault()
            mainRef.current?.focus()
          }}
        >
          Skip to main content
        </a>
      )}
      <Landscape theme={theme} phase={active.session?.phase} />
      {!isWelcoming && (
        <Header isSessionActive={!!active.session} page={page} />
      )}
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        aria-busy={active.isRestoring}
      >
        {(isWelcoming || welcome === 'leaving') && (
          <Welcome isLeaving={!isWelcoming} onEnter={handleEnter} />
        )}
        {isWelcoming ? null : active.session ? (
          <SessionTimer
            session={active.session}
            now={active.now}
            isBusy={active.isBusy}
            onPause={() => {
              music.resumeFromClick()
              active.pause()
            }}
            onContinue={handleContinue}
            onFinish={() => void active.finish()}
          />
        ) : page === 'home' ? (
          <Home
            theme={theme}
            isDisabled={active.isBusy || active.isRestoring}
            onThemeChange={setTheme}
            onStart={(focus, rest) => void handleStart(focus, rest)}
          />
        ) : (
          <div className="activity-page">
            {page === 'history' ? (
              <SessionHistory notify={notify} />
            ) : (
              <Insights />
            )}
          </div>
        )}
      </main>
      <Toast message={toast} />
    </div>
  )
}

export default App
