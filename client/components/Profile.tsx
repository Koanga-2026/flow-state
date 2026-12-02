// Pseudocode:
//   show the signed-in user's details and let them save a custom name and picture
//   a picture that cannot be opened is explained, and the old one is kept
//   keyboard focus goes to the name when editing starts, and to the heading
//   when it ends
//   summarize completed sessions using the same session log as Insights
//   Sign out steps aside while editing, so it can't be pressed by mistake
//   guest -> the same locked panel as History and Insights

import { useAuth0 } from '@auth0/auth0-react'
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { DEFAULT_PROFILE_PICTURE, pictureOf } from '../../models/user'
import useProfile from '../hooks/useProfile'
import useSaveProfile from '../hooks/useSaveProfile'
import useSessions from '../hooks/useSessions'
import { formatDuration, pluraliseDays } from '../lib/format'
import { currentStreak } from '../lib/insights'
import { prepareProfilePicture } from '../lib/profilePicture'
import LockedPanel from './LockedPanel'
import StatTile from './StatTile'
import '../styles/insights.css'
import '../styles/profile.css'

interface Props {
  now?: Date
}

function Profile({ now = new Date() }: Props) {
  const { isLoading, isAuthenticated, user, logout } = useAuth0()
  const profile = useProfile()
  const saveProfile = useSaveProfile()
  const sessions = useSessions()
  const [isEditing, setIsEditing] = useState(false)
  const [hasSaved, setHasSaved] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isEditing) nameRef.current?.focus()
  }, [isEditing])
  useEffect(() => {
    if (!hasSaved) return
    const timeout = window.setTimeout(() => setHasSaved(false), 3000)
    return () => window.clearTimeout(timeout)
  }, [hasSaved])
  const [draftPicture, setDraftPicture] = useState('')
  const [pictureError, setPictureError] = useState('')
  const [isPreparingPicture, setIsPreparingPicture] = useState(false)
  const isSaving = isPreparingPicture || saveProfile.isPending
  const name =
    profile.data?.display_name ||
    user?.name ||
    user?.given_name ||
    user?.nickname
  const picture = pictureOf(profile.data, user?.picture)
  const previewPicture = isEditing ? draftPicture || picture : picture
  const completedSessions = sessions.data?.filter(
    (session) => session.ended_at && session.total_focus_seconds > 0,
  )
  const focusSeconds = completedSessions?.reduce(
    (total, session) => total + session.total_focus_seconds,
    0,
  )

  function handleSignOut() {
    void logout({ logoutParams: { returnTo: window.location.origin } })
  }

  function handleEdit() {
    saveProfile.reset()
    setHasSaved(false)
    setDraftPicture(profile.data?.picture_url ?? '')
    setPictureError('')
    setIsEditing(true)
  }

  function handleClose() {
    setIsEditing(false)
    headingRef.current?.focus()
  }

  async function handlePictureChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setPictureError('')
    setIsPreparingPicture(true)
    try {
      setDraftPicture(await prepareProfilePicture(file))
    } catch (error) {
      setPictureError(
        error instanceof Error ? error.message : 'Could not open that image.',
      )
    } finally {
      setIsPreparingPicture(false)
    }
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const form = new FormData(event.currentTarget)
    saveProfile.mutate(
      {
        display_name: String(form.get('display_name') ?? ''),
        picture_url: draftPicture,
      },
      {
        onSuccess: () => {
          handleClose()
          setHasSaved(true)
        },
      },
    )
  }

  return (
    <section className="profile-page" aria-labelledby="profile-heading">
      <h1 id="profile-heading" ref={headingRef} tabIndex={-1}>
        Profile
      </h1>
      {!isLoading && isAuthenticated && (
        <>
          <div className="profile-details">
            <img
              src={previewPicture}
              alt={isEditing ? 'Profile picture preview' : ''}
              referrerPolicy="no-referrer"
            />
            <div>
              <h2>{name || 'Your account'}</h2>
              {user?.email && user.email !== name && (
                <p className="profile-email">{user.email}</p>
              )}
            </div>
            {!isEditing && profile.data && (
              <button type="button" className="quiet" onClick={handleEdit}>
                Edit profile
              </button>
            )}
            {!isEditing && (
              <button
                type="button"
                className="quiet profile-sign-out"
                onClick={handleSignOut}
              >
                Sign out
              </button>
            )}
          </div>
          {profile.isError && !profile.data && (
            <p role="status">Could not load your profile.</p>
          )}
          {hasSaved && <p role="status">Profile saved.</p>}
          {isEditing && (
            <form className="profile-editor" onSubmit={handleSave}>
              <label>
                Display name
                <input
                  ref={nameRef}
                  name="display_name"
                  maxLength={80}
                  defaultValue={profile.data?.display_name ?? ''}
                  placeholder={user?.name || user?.given_name || user?.nickname}
                  disabled={isSaving}
                />
              </label>
              <hr className="profile-divider" aria-hidden="true" />
              <label>
                Choose a profile picture
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => void handlePictureChange(event)}
                  disabled={isSaving}
                />
              </label>
              {previewPicture !== DEFAULT_PROFILE_PICTURE && (
                <div className="profile-actions">
                  <button
                    type="button"
                    className="quiet"
                    disabled={isSaving}
                    onClick={() => {
                      setDraftPicture(DEFAULT_PROFILE_PICTURE)
                      setPictureError('')
                    }}
                  >
                    Remove profile picture
                  </button>
                </div>
              )}
              {isPreparingPicture && <p role="status">Preparing picture…</p>}
              {pictureError && <p role="alert">{pictureError}</p>}
              {saveProfile.isError && (
                <p role="alert">{saveProfile.error.message}</p>
              )}
              <div className="profile-actions">
                <button className="quiet" disabled={isSaving}>
                  {saveProfile.isPending ? 'Saving…' : 'Save profile'}
                </button>
                <button
                  type="button"
                  className="quiet"
                  onClick={handleClose}
                  disabled={isSaving}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="profile-stats">
            <h2>Your stats</h2>
            {completedSessions && focusSeconds !== undefined ? (
              <div className="insights-stats">
                <StatTile
                  value={String(completedSessions.length)}
                  label="completed sessions"
                />
                <StatTile
                  value={formatDuration(focusSeconds)}
                  label="total focus"
                />
                <StatTile
                  value={pluraliseDays(currentStreak(completedSessions, now))}
                  label="current streak"
                />
              </div>
            ) : (
              <p role="status">
                {sessions.isError
                  ? 'We couldn’t load your stats just now.'
                  : 'Loading stats…'}
              </p>
            )}
          </div>
        </>
      )}
      {!isLoading && !isAuthenticated && (
        <LockedPanel
          title="Sign in to see your profile"
          description="Choose a display name and picture, and see your totals at a glance."
        />
      )}
    </section>
  )
}

export default Profile
