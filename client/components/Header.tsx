// Pseudocode:
//   center the Flowstate symbol and wordmark
//   link to setup, flows, history and insights while no session is running
//   -> wide screens: the words; phones: an icon per tab with its word in
//      small type underneath
//   show account actions while there is no session in progress

import type { ReactNode } from 'react'
import type { UserProfile } from '../../models/user'
import type { Page } from '../hooks/useDocumentTitle'
import AuthButtons from './AuthButtons'
import LogoMark from './LogoMark'

interface Props {
  isSessionActive: boolean
  page: Page
  profile?: UserProfile
}

interface Tab {
  page: Page
  label: string
  icon: ReactNode
}

// Simple line drawings, so a glance is enough without reading a word
const TABS: Tab[] = [
  {
    page: 'home',
    label: 'Session',
    icon: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2M10 2h4" />
      </>
    ),
  },
  {
    page: 'flows',
    label: 'Flows',
    icon: (
      <path d="M2 7c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 6 0M2 12c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 6 0M2 17c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 6 0" />
    ),
  },
  {
    page: 'history',
    label: 'History',
    icon: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5M12 7v5l3 2" />
      </>
    ),
  },
  {
    page: 'rhythm',
    label: 'Insights',
    icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  },
]

function Header({ isSessionActive, page, profile }: Props) {
  return (
    <header className="app-header">
      <span className="header-wordmark">
        <LogoMark />
        Flowstate
      </span>
      {!isSessionActive && (
        <nav className="workspace-nav" aria-label="Workspace">
          {TABS.map((tab) => (
            <a
              key={tab.page}
              href={`#${tab.page}`}
              aria-current={page === tab.page ? 'page' : undefined}
            >
              <svg
                className="nav-icon"
                viewBox="0 0 24 24"
                width="24"
                height="24"
                aria-hidden="true"
              >
                {tab.icon}
              </svg>
              <span className="nav-label">{tab.label}</span>
            </a>
          ))}
        </nav>
      )}
      {!isSessionActive && (
        <AuthButtons isProfilePage={page === 'profile'} profile={profile} />
      )}
    </header>
  )
}

export default Header
