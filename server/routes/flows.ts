import express from 'express'
import { checkJwt, userIdOf } from '../auth0'
import * as db from '../db/flows'
import type { Flow, FlowUpdate } from '../../models/flow'
import { deleteFile, isOwnFile } from '../storage'
import { parseFlowUpdate, parseNewFlow } from '../validators/flows'
import { parseId } from '../validators/sessions'

const router = express.Router()

// Flows are saved to an account, so every route needs a signed-in user:
// no token -> 401
router.use(checkJwt)

// A flow may only use files its owner uploaded, not links to anywhere else
function hasOwnFiles(changes: FlowUpdate, userId: string): boolean {
  const { image_url, audio_url } = changes
  return (
    (!image_url || isOwnFile(image_url, 'picture', userId)) &&
    (!audio_url || isOwnFile(audio_url, 'music', userId))
  )
}

// Pseudocode: delete the flow's files that it no longer uses
//             -> a file that cannot be deleted is logged, not an error,
//                because the flow itself is already saved
async function deleteUnusedFiles(
  before: Flow,
  after: FlowUpdate,
  userId: string,
): Promise<void> {
  const unused = [
    after.image_url !== undefined && before.image_url !== after.image_url
      ? before.image_url
      : null,
    after.audio_url !== undefined && before.audio_url !== after.audio_url
      ? before.audio_url
      : null,
  ].filter((url) => url !== null)
  for (const url of unused) {
    await deleteFile(url, userId).catch((error) => console.error(error))
  }
}

// GET /api/v1/flows
// Pseudocode: load every one of this user's flows -> send them as JSON
router.get('/', async (req, res) => {
  try {
    const flows = await db.getFlows(userIdOf(req))
    res.json(flows)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not load your flows' })
  }
})

// POST /api/v1/flows
// Pseudocode: validate name/focus/break/theme/files -> 400 if invalid
//             -> save the new flow -> 201 with the saved flow
router.post('/', async (req, res) => {
  const data = parseNewFlow(req.body)
  if (!data || !hasOwnFiles(data, userIdOf(req))) {
    res.status(400).json({
      message:
        'Provide a name, valid focus and break lengths, theme and uploads',
    })
    return
  }
  try {
    const flow = await db.addFlow(data, userIdOf(req))
    res.status(201).json(flow)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not save your flow' })
  }
})

// PATCH /api/v1/flows/:id
// Pseudocode: check the id and the changed fields -> 400 if invalid
//             -> 404 if they have no such flow
//             -> update it, delete any files it replaced -> 204
router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const changes = parseFlowUpdate(req.body)
  const userId = userIdOf(req)
  if (id === null || !changes || !hasOwnFiles(changes, userId)) {
    res.status(400).json({ message: 'Invalid flow update' })
    return
  }
  try {
    const flow = await db.getFlowById(id, userId)
    if (!flow) {
      res.status(404).json({ message: 'Flow not found' })
      return
    }
    await db.updateFlowById(id, userId, changes)
    await deleteUnusedFiles(flow, changes, userId)
    res.sendStatus(204)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not save your flow' })
  }
})

// DELETE /api/v1/flows/:id
// Pseudocode: check the id -> 404 if they have no such flow
//             -> delete it and its files -> 204
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(400).json({ message: 'Flow id must be a number' })
    return
  }
  const userId = userIdOf(req)
  try {
    const flow = await db.getFlowById(id, userId)
    if (!flow) {
      res.status(404).json({ message: 'Flow not found' })
      return
    }
    await db.deleteFlowById(id, userId)
    await deleteUnusedFiles(flow, { image_url: null, audio_url: null }, userId)
    res.sendStatus(204)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not delete your flow' })
  }
})

export default router
