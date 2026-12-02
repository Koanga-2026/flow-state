import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Flow } from '../models/flow'
import type { Session, SessionData, Theme } from '../models/session'
import Flows from './components/Flows'
import Header from './components/Header'
import Home from './components/Home'
import Insights from './components/Insights'
import Landscape from './components/Landscape'
import Profile from './components/Profile'
import RateSession from './components/RateSession'
import SessionHistory from './components/SessionHistory'
import SessionTimer from './components/SessionTimer'
import Toast from './components/Toast'
import Welcome from './components/Welcome'
import useActiveSession from './hooks/useActiveSession'
import useBodyTheme from './hooks/useBodyTheme'
import useDocumentTitle from './hooks/useDocumentTitle'
import useProfile from './hooks/useProfile'
import useSessionMusic from './hooks/useSessionMusic'
import useToast from './hooks/useToast'
import useWelcome from './hooks/useWelcome'
import './styles/atmosphere.css'

// Pseudocode:
//   start of a visit   -> only the welcome screen, then the home page
//   no running session -> show the home screen with the start form
//   running session    -> show the timer
//   just finished      -> ask how it felt, in the same scene, until rated or
//                         skipped
//   while idle         -> switch between setup, flows, history, insights, and profile by
//                         URL hash
//   use a flow         -> start its session straight away, with its own picture
//                         and music if it has them
//   after a session    -> keyboard focus back on Start
//   always             -> header and toast
//   resume click       -> restart permitted audio, then resume the timer
//   active session     -> fade to the session scene and disable brand navigation
//
// The timer logic lives in useActiveSession and the music in
// useSessionMusic; App only wires them to the screens.

// A flow's own picture and music, while its session runs
type Media = Pick<SessionData, 'image_url' | 'audio_url'>

function subscribeToPage(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function getPage() {
  if (window.location.hash === '#flows') return 'flows'
  if (window.location.hash === '#history') return 'history'
  if (window.location.hash === '#rhythm') return 'rhythm'
  if (window.location.hash === '#profile') return 'profile'
  return 'home'
}

function App() {
  const page = useSyncExternalStore(subscribeToPage, getPage)
  const previousPage = useRef(page)
  const mainRef = useRef<HTMLElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)
  const [theme, setTheme] = useState<Theme>('lofi')
  const [media, setMedia] = useState<Media>({})
  const { data: profile } = useProfile()
  const { toast, notify } = useToast()
  const { welcome, enter, skip } = useWelcome()
  const handleRestore = useCallback((record: Session) => {
    setTheme(record.theme)
    setMedia(record)
  }, [])
  const active = useActiveSession({ notify, onRestore: handleRestore })
  const music = useSessionMusic(
    active.session,
    notify,
    active.now,
    theme,
    media.audio_url ?? undefined,
  )
  useBodyTheme(theme)
  useDocumentTitle(active.session, active.now, page)

  useEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page
    // Screen readers start reading the new page, but the view stays still
    if (!active.session) mainRef.current?.focus({ preventScroll: true })
  }, [page, active.session])

  // A session that was still running matters more than a welcome
  const isWelcoming = welcome === 'showing' && !active.session

  useEffect(() => {
    if (active.session && welcome === 'showing') skip()
  }, [active.session, welcome, skip])

  // The scene and the hidden menu last until the session is rated or skipped
  const isInSession = !!active.session || active.finishedId !== null

  // Back on the Session page after a session, land on its main action
  const wasInSession = useRef(isInSession)
  useEffect(() => {
    if (wasInSession.current && !isInSession) startRef.current?.focus()
    wasInSession.current = isInSession
  }, [isInSession])

  function handleEnter() {
    enter()
    if (page !== 'home') window.location.hash = 'home'
  }

  async function handleStart(data: SessionData) {
    setTheme(data.theme)
    setMedia(data)
    // Music must start inside the click, before waiting for the server
    music.startFresh({
      theme: data.theme,
      ownTrackUrl: data.audio_url ?? undefined,
    })
    const isStarted = await active.start(data)
    if (!isStarted) music.stop()
    return isStarted
  }

  async function handleUseFlow(flow: Flow) {
    const { id, focus_minutes, break_minutes, theme, image_url, audio_url } =
      flow
    const isStarted = await handleStart({
      focus_minutes,
      break_minutes,
      theme,
      image_url,
      audio_url,
      flow_id: id,
    })
    // So finishing leads back to the Session page, like any other session
    if (isStarted) window.location.hash = 'home'
  }

  function handleContinue() {
    music.playNextFocus()
    active.continueSession()
  }

  return (
    <div className="app-shell" data-session-active={isInSession}>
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
      <Landscape
        theme={theme}
        phase={active.session?.phase ?? (isInSession ? 'ready' : undefined)}
        imageUrl={isInSession ? media.image_url : undefined}
      />
      {!isWelcoming && (
        <Header isSessionActive={isInSession} page={page} profile={profile} />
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
            isSoundOn={music.isSoundOn}
            isMuted={music.isMuted}
            onToggleSound={music.toggleMute}
            onPause={() => {
              music.resumeFromClick()
              active.pause()
            }}
            onContinue={handleContinue}
            onFinish={() => void active.finish()}
          />
        ) : active.finishedId !== null ? (
          <RateSession
            sessionId={active.finishedId}
            focusSeconds={active.finishedFocusSeconds}
            notify={notify}
            onClose={active.closeFinished}
          />
        ) : page === 'home' ? (
          <Home
            theme={theme}
            isDisabled={active.isBusy || active.isRestoring}
            startRef={startRef}
            onThemeChange={setTheme}
            onStart={(focus, rest) =>
              void handleStart({
                focus_minutes: focus,
                break_minutes: rest,
                theme,
              })
            }
          />
        ) : (
          <div className="activity-page">
            {page === 'flows' && (
              <Flows
                isDisabled={active.isBusy || active.isRestoring}
                notify={notify}
                onUse={(flow) => void handleUseFlow(flow)}
              />
            )}
            {page === 'history' && <SessionHistory notify={notify} />}
            {page === 'rhythm' && <Insights />}
            {page === 'profile' && <Profile />}
          </div>
        )}
      </main>
      <Toast message={toast} />
    </div>
  )
}

export default App
