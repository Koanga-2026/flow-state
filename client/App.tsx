import { useState } from 'react'
import type { Theme } from '../models/session'
import Header from './components/Header'
import Home from './components/Home'
import Insights from './components/Insights'
import Landscape from './components/Landscape'
import SessionHistory from './components/SessionHistory'
import SessionTimer from './components/SessionTimer'
import Toast from './components/Toast'
import useActiveSession from './hooks/useActiveSession'
import useAmbience from './hooks/useAmbience'
import useBodyTheme from './hooks/useBodyTheme'
import useDocumentTitle from './hooks/useDocumentTitle'
import useSessionMusic from './hooks/useSessionMusic'
import useToast from './hooks/useToast'
import './styles/atmosphere.css'

// Pseudocode:
//   no running session -> show the home screen with the start form
//   running session    -> show the timer
//   home only          -> session log
//   always             -> header with sound toggle and toast
//   resume click       -> restart permitted audio, then resume the timer
//   active session     -> fade to the session scene and disable brand navigation
//
// The timer logic lives in useActiveSession and the music in
// useSessionMusic; App only wires them to the screens.
function App() {
  const [theme, setTheme] = useState<Theme>('lofi')
  const { toast, notify } = useToast()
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
  useDocumentTitle(active.session, active.now)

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
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Landscape
        theme={theme}
        isSessionActive={!!active.session}
        phase={active.session?.phase}
        paused={active.session?.paused}
      />
      <Header
        isSoundOn={music.isSoundOn}
        isSessionActive={!!active.session}
        onToggleSound={music.toggleSound}
      />
      <main id="main-content" tabIndex={-1} aria-busy={active.isRestoring}>
        {active.session ? (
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
        ) : (
          <Home
            theme={theme}
            isDisabled={active.isBusy || active.isRestoring}
            onThemeChange={setTheme}
            onStart={(focus, rest) => void handleStart(focus, rest)}
          />
        )}
        {!active.session && <SessionHistory notify={notify} />}
        {!active.session && <Insights />}
      </main>
      <Toast message={toast} />
    </div>
  )
}

export default App
