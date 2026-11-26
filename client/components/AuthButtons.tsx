// Pseudocode:
//   while Auth0 is still checking who you are -> show nothing (no flicker)
//   signed out -> show a "Sign in" button
//              -> clicking it sends you to the Auth0 sign-in page
//   signed in  -> show your picture and name, and a "Sign out" button
//              -> clicking it signs you out and brings you back home

import { useAuth0 } from '@auth0/auth0-react'
import { IfAuthenticated, IfNotAuthenticated } from './Authenticated'

function AuthButtons() {
  const { isLoading, user, loginWithRedirect, logout } = useAuth0()

  if (isLoading) return null

  function handleSignIn() {
    void loginWithRedirect()
  }

  function handleSignOut() {
    void logout({ logoutParams: { returnTo: window.location.origin } })
  }

  const name = user?.given_name || user?.nickname || user?.name

  return (
    <div className="auth">
      <IfAuthenticated>
        <span className="auth-user">
          {user?.picture && (
            <img
              className="auth-avatar"
              src={user.picture}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <span className="auth-name">{name}</span>
        </span>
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
