// Pseudocode:
//   center the Flowstate symbol and wordmark
//   link to setup, flows, history and insights while no session is running
//   show account actions while there is no session in progress

import type { UserProfile } from '../../models/user'
import type { Page } from '../hooks/useDocumentTitle'
import AuthButtons from './AuthButtons'
import LogoMark from './LogoMark'

interface Props {
  isSessionActive: boolean
  page: Page
  profile?: UserProfile
}

function Header({ isSessionActive, page, profile }: Props) {
  return (
    <header className="app-header">
      <span className="header-wordmark">
        <LogoMark />
        Flowstate
      </span>
      {!isSessionActive && (
        <nav className="workspace-nav" aria-label="Workspace">
          <a href="#home" aria-current={page === 'home' ? 'page' : undefined}>
            Session
          </a>
          <a href="#flows" aria-current={page === 'flows' ? 'page' : undefined}>
            Flows
          </a>
          <a
            href="#history"
            aria-current={page === 'history' ? 'page' : undefined}
          >
            History
          </a>
          <a
            href="#rhythm"
            aria-current={page === 'rhythm' ? 'page' : undefined}
          >
            Insights
          </a>
        </nav>
      )}
      {!isSessionActive && (
        <AuthButtons isProfilePage={page === 'profile'} profile={profile} />
      )}
    </header>
  )
}

export default Header
