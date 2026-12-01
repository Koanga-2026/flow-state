// Pseudocode:
//   read or save the current profile using the caller's access token

import type { UserProfile } from '../../models/user'

export async function requestProfile(
  token: string | undefined,
  changes?: { display_name: string; picture_url: string },
): Promise<UserProfile> {
  if (!token) throw new Error('Sign in to access your profile.')
  const response = await fetch('/api/v1/profile', {
    method: changes ? 'PATCH' : 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: changes ? JSON.stringify(changes) : undefined,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message || 'Could not access your profile.')
  }
  return response.json()
}
