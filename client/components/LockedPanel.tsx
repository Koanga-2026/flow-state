// Pseudocode:
//   cover a section a guest can't use yet (Flows, History, Insights, Profile)
//   -> behind: a few blurred placeholder bars, a hint of what's inside
//   -> on top: a lock, a short "sign in to see..." message and a Sign in
//      button that goes to the Auth0 sign-in page

import { useAuth0 } from '@auth0/auth0-react'

interface Props {
  title: string
  description: string
}

function LockedPanel({ title, description }: Props) {
  const { loginWithRedirect } = useAuth0()

  function handleSignIn() {
    void loginWithRedirect()
  }

  return (
    <div className="locked">
      {/* Decoration only: screen readers just hear the message */}
      <div className="locked-preview" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="locked-message">
        <svg
          className="locked-icon"
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <p className="locked-title">{title}</p>
        <p className="locked-description">{description}</p>
        <button type="button" className="quiet" onClick={handleSignIn}>
          Sign in
        </button>
      </div>
    </div>
  )
}

export default LockedPanel
