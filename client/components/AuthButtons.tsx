// Pseudocode:
//   while Auth0 is still checking who you are -> show nothing (no flicker)
//   signed out -> show a "Sign in" button
//              -> clicking it sends you to the Auth0 sign-in page
//   signed in  -> link your picture to your profile

import { useAuth0 } from '@auth0/auth0-react'
import { DEFAULT_PROFILE_PICTURE, type UserProfile } from '../../models/user'
import { IfAuthenticated, IfNotAuthenticated } from './Authenticated'

interface Props {
  isProfilePage: boolean
  profile?: UserProfile
}

function AuthButtons({ isProfilePage, profile }: Props) {
  const { isLoading, user, loginWithRedirect } = useAuth0()

  if (isLoading) return null

  function handleSignIn() {
    void loginWithRedirect()
  }

  const picture =
    profile?.picture_url || user?.picture || DEFAULT_PROFILE_PICTURE

  return (
    <div className="auth">
      <IfAuthenticated>
        <a
          className="auth-user"
          href="#profile"
          aria-label="Profile"
          aria-current={isProfilePage ? 'page' : undefined}
        >
          <img
            className="auth-avatar"
            src={picture}
            alt=""
            referrerPolicy="no-referrer"
          />
        </a>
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
