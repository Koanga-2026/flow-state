import express from 'express'
import * as db from '../db/sessions'
import {
  parseId,
  parseNewSession,
  parseSessionUpdate,
} from '../validators/sessions'

const router = express.Router()

// GET /api/v1/sessions
// Pseudocode: load every session from the db -> send them as JSON
router.get('/', async (req, res) => {
  try {
    const sessions = await db.getSessions()
    res.json(sessions)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not load your sessions' })
  }
})

// GET /api/v1/sessions/:id
// Pseudocode: check the id -> load that session -> 404 if missing, else send it
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(400).json({ message: 'Session id must be a number' })
    return
  }
  try {
    const session = await db.getSessionById(id)
    if (!session) {
      res.status(404).json({ message: 'Session not found' })
      return
    }
    res.json(session)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not load your session' })
  }
})

// POST /api/v1/sessions
// Pseudocode: validate focus/break/theme/links -> 400 if invalid
//             -> save the new session -> 201 with the saved session
router.post('/', async (req, res) => {
  const data = parseNewSession(req.body)
  if (!data) {
    res.status(400).json({
      message: 'Provide valid focus and break lengths, theme and links',
    })
    return
  }
  try {
    const session = await db.addSession(data)
    res.status(201).json(session)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not start your session' })
  }
})

// PATCH /api/v1/sessions/:id
// Pseudocode: check the id and the changed fields -> 400 if invalid
//             -> update the session -> 404 if nothing changed, else 204
router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const changes = parseSessionUpdate(req.body)
  if (id === null || !changes) {
    res.status(400).json({ message: 'Invalid session update' })
    return
  }
  try {
    const changed = await db.updateSessionById(id, changes)
    if (!changed) {
      res.status(404).json({ message: 'Session not found' })
      return
    }
    res.sendStatus(204)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not save your session' })
  }
})

// DELETE /api/v1/sessions/:id
// Pseudocode: check the id -> delete it -> 404 if nothing deleted, else 204
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(400).json({ message: 'Session id must be a number' })
    return
  }
  try {
    const deleted = await db.deleteSessionById(id)
    if (!deleted) {
      res.status(404).json({ message: 'Session not found' })
      return
    }
    res.sendStatus(204)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not delete your session' })
  }
})

export default router
