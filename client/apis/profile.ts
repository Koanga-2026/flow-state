// Pseudocode:
//   read or save the current profile using the caller's access token
//   no token -> ask them to sign in, without asking the server
//   the server gives no reason -> say it was the profile that failed

import type { UserProfile } from '../../models/user'
import request, { ApiError, UNKNOWN_ERROR } from './request'

export async function requestProfile(
  token: string | undefined,
  changes?: { display_name: string; picture_url: string },
): Promise<UserProfile> {
  if (!token) throw new Error('Sign in to access your profile.')
  const method = changes ? 'PATCH' : 'GET'
  try {
    return await request<UserProfile>('/api/v1/profile', method, changes, token)
  } catch (error) {
    if (error instanceof ApiError && error.message === UNKNOWN_ERROR) {
      throw new ApiError('Could not access your profile.', error.status)
    }
    throw error
  }
}
