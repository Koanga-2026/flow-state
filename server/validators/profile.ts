import { DEFAULT_PROFILE_PICTURE, type UserProfile } from '../../models/user'

// Pseudocode:
//   parseProfile   -> both fields must be text; trim them; a name of up to
//                     80 characters and a valid picture, or null
//   isValidPicture -> none, the default, a small JPEG made by the app, or
//                     an https link without a password

const JPEG_PREFIX = 'data:image/jpeg;base64,'
const MAX_PICTURE_LENGTH = 60_000

function isValidPicture(picture: string): boolean {
  if (!picture || picture === DEFAULT_PROFILE_PICTURE) return true
  if (picture.startsWith(JPEG_PREFIX)) {
    const base64 = picture.slice(JPEG_PREFIX.length)
    if (
      picture.length > MAX_PICTURE_LENGTH ||
      base64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
    ) {
      return false
    }
    const bytes = Buffer.from(base64, 'base64')
    return (
      bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) &&
      bytes.subarray(-2).equals(Buffer.from([0xff, 0xd9]))
    )
  }
  if (picture.length > 2048) return false
  try {
    const url = new URL(picture)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

export function parseProfile(body: unknown): UserProfile | null {
  if (!body || typeof body !== 'object') return null
  if (!('display_name' in body) || typeof body.display_name !== 'string') {
    return null
  }
  if (!('picture_url' in body) || typeof body.picture_url !== 'string') {
    return null
  }
  const name = body.display_name.trim()
  const picture = body.picture_url.trim()
  if (name.length > 80 || !isValidPicture(picture)) return null
  return { display_name: name || null, picture_url: picture || null }
}
