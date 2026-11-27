// Pseudocode:
//   GET /api/v1/ambience/:theme -> the streaming link for that atmosphere's
//   nature sound, looked up on Freesound by the server
import express from 'express'
import { isNatureTheme } from '../../models/session'
import { ambienceUrl } from '../freesound'

const router = express.Router()

// GET /api/v1/ambience/:theme
// Pseudocode: lofi or unknown theme -> 404
//   -> otherwise send { url } -> Freesound or key trouble -> 503
router.get('/:theme', async (req, res) => {
  const { theme } = req.params
  if (!isNatureTheme(theme)) {
    res.status(404).json({ message: 'No ambient sound for that theme' })
    return
  }
  try {
    const url = await ambienceUrl(theme)
    res.json({ url })
  } catch (error) {
    console.error(error)
    res.status(503).json({ message: 'Ambient sound is unavailable right now' })
  }
})

export default router
