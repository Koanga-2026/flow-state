// Pseudocode:
//   each nature atmosphere has one hand-picked CC0 sound on Freesound
//   (CC0 means free to use with no credit needed)
//   ambienceUrl(theme)
//     -> already looked up -> answer from memory
//     -> otherwise ask the Freesound API for the sound's streaming link,
//        using FREESOUND_API_KEY so the key never reaches the browser
//     -> no key, or Freesound fails -> throw
import type { NatureTheme } from '../models/session'

// Sound ids from freesound.org/s/<id>, picked by listening to each
export const AMBIENCE_SOUNDS: Record<NatureTheme, number> = {
  forest: 678435, // soft rain falling on leaves
  ocean: 578524, // calm ocean waves
  dusk: 333221, // crickets at night on a back porch
}

const API_ROOT = 'https://freesound.org/apiv2/sounds'

// The links don't change, so Freesound is asked once per server start
const cache = new Map<NatureTheme, string>()

export async function ambienceUrl(theme: NatureTheme): Promise<string> {
  const cached = cache.get(theme)
  if (cached) return cached
  const key = process.env.FREESOUND_API_KEY
  if (!key) throw new Error('FREESOUND_API_KEY is not set')

  const response = await fetch(
    `${API_ROOT}/${AMBIENCE_SOUNDS[theme]}/?fields=previews`,
    { headers: { Authorization: `Token ${key}` } },
  )
  if (!response.ok) throw new Error(`Freesound replied ${response.status}`)
  const body = (await response.json()) as {
    previews?: Record<string, string>
  }
  const url = body.previews?.['preview-hq-mp3']
  if (!url) throw new Error('Freesound sent no preview link')
  cache.set(theme, url)
  return url
}
