// Pseudocode:
//   ask our server for the streaming link of an atmosphere's nature sound
//   -> not OK -> throw an ApiError with the status
import type { NatureTheme } from '../../models/session'
import { ApiError } from './sessions'

export async function getAmbienceUrl(theme: NatureTheme): Promise<string> {
  const response = await fetch(`/api/v1/ambience/${theme}`)
  if (!response.ok) {
    throw new ApiError('Ambient sound is unavailable', response.status)
  }
  const body = (await response.json()) as { url: string }
  return body.url
}
