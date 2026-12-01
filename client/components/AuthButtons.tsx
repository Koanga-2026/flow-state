// Pseudocode:
//   while Auth0 is still checking who you are -> show nothing (no flicker)
//   signed out -> show a "Sign in" button
//              -> clicking it sends you to the Auth0 sign-in page
//   signed in  -> link your picture and name to your profile
//              -> show a "Sign out" button
//              -> clicking it signs you out and brings you back home

import { useAuth0 } from '@auth0/auth0-react'
import type { UserProfile } from '../../models/user'
import { IfAuthenticated, IfNotAuthenticated } from './Authenticated'

interface Props {
  isProfilePage: boolean
  profile?: UserProfile
}

function AuthButtons({ isProfilePage, profile }: Props) {
  const { isLoading, user, loginWithRedirect, logout } = useAuth0()

  if (isLoading) return null

  function handleSignIn() {
    void loginWithRedirect()
  }

  function handleSignOut() {
    void logout({ logoutParams: { returnTo: window.location.origin } })
  }

  const name =
    profile?.display_name || user?.given_name || user?.nickname || user?.name
  const picture = profile?.picture_url || user?.picture

  return (
    <div className="auth">
      <IfAuthenticated>
        <a
          className="auth-user"
          href="#profile"
          aria-label="Profile"
          aria-current={isProfilePage ? 'page' : undefined}
        >
          {picture ? (
            <img
              className="auth-avatar"
              src={picture}
              alt=""
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="auth-avatar" aria-hidden="true">
              {name?.trim().charAt(0).toUpperCase() || 'P'}
            </span>
          )}
          <span className="auth-name">{name || 'Profile'}</span>
        </a>
        <button type="button" className="quiet" onClick={handleSignOut}>
          Sign out
        </button>
      </IfAuthenticated>
      <IfNotAuthenticated>
        <button type="button" className="quiet" onClick={handleSignIn}>
          Sign in
        </button>
      </IfNotAuthenticated>
    </div>
  )
}

export default AuthButtons
