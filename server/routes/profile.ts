// Pseudocode:
//   authenticate each request, then read or update the caller's profile
//   validate both editable fields before saving

import express from 'express'
import { checkJwt, userIdOf } from '../auth0'
import { getProfile, saveProfile } from '../db/users'
import { parseProfile } from '../validators/profile'

const router = express.Router()
router.use(checkJwt)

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
