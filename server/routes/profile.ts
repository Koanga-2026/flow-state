// Pseudocode:
//   authenticate each request, then read or update the caller's profile
//   validate both editable fields before saving

import express from 'express'
import { DEFAULT_PROFILE_PICTURE, type UserProfile } from '../../models/user'
import { checkJwt, userIdOf } from '../auth0'
import { getProfile, saveProfile } from '../db/users'

const router = express.Router()
router.use(checkJwt)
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

function parseProfile(body: unknown): UserProfile | null {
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

router.get('/', async (req, res) => {
  try {
    res.json(await getProfile(userIdOf(req)))
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not load your profile' })
  }
})

router.patch('/', express.json({ limit: '64kb' }), async (req, res) => {
  const profile = parseProfile(req.body)
  if (!profile) {
    res.status(400).json({
      message:
        'Use up to 80 characters for your name and choose a photo or an HTTPS image URL.',
    })
    return
  }
  try {
    await saveProfile(userIdOf(req), profile)
    res.json(profile)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not save your profile' })
  }
})

export default router
