import { useState } from 'react'
import type { Theme } from '../models/session'
import Footer from './components/Footer'
import Header from './components/Header'
import Home from './components/Home'
import Insights from './components/Insights'
import Landscape from './components/Landscape'
import SessionHistory from './components/SessionHistory'
import SessionTimer from './components/SessionTimer'
import Toast from './components/Toast'
import useActiveSession from './hooks/useActiveSession'
import useBodyTheme from './hooks/useBodyTheme'
import useDocumentTitle from './hooks/useDocumentTitle'
import useSessionMusic from './hooks/useSessionMusic'
import useToast from './hooks/useToast'

// Pseudocode:
//   no running session -> show the home screen with the start form
//   running session    -> show the timer
//   always             -> header with sound toggle, session log, toast
//   no running session -> also the "Your rhythm" insights under the log
//
// The timer logic lives in useActiveSession and the music in
// useSessionMusic; App only wires them to the screens.
function App() {
  const [theme, setTheme] = useState<Theme>('forest')
  const { toast, notify } = useToast()
  const active = useActiveSession({ notify, onRestore: setTheme })
  const music = useSessionMusic(active.session, notify)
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
    <>
      <Landscape />
      <Header
        isSoundOn={music.isSoundOn}
        isSessionActive={active.session !== null}
        onToggleSound={music.toggleSound}
      />
      <main aria-busy={active.isRestoring}>
        {active.session ? (
          <SessionTimer
            session={active.session}
            now={active.now}
            isBusy={active.isBusy}
            onPause={active.pause}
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
        <SessionHistory activeId={active.session?.id} notify={notify} />
        {!active.session && <Insights />}
      </main>
      <Footer />
      <Toast message={toast} />
    </>
  )
}

export default App
