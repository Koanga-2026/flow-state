import express from 'express'
import type { ErrorRequestHandler, Request, RequestHandler } from 'express'
import {
  isUploadKind,
  MAX_UPLOAD_BYTES,
  UPLOAD_KINDS,
} from '../../models/upload'
import type { UploadKind } from '../../models/upload'
import { checkJwt, userIdOf } from '../auth0'
import { isFileInUse } from '../db/flows'
import { detectFileType } from '../fileType'
import {
  deleteFile,
  isOwnFile,
  LOCAL_UPLOADS,
  saveFile,
  StorageUnavailableError,
} from '../storage'

const router = express.Router()

// Stops one account filling the bucket. Forgotten when the server restarts.
export const MAX_UPLOADS_PER_HOUR = 40
const HOUR_MS = 60 * 60 * 1000
const recentUploads = new Map<string, number[]>()

function hasUploadsLeft(userId: string, now = Date.now()): boolean {
  const recent = (recentUploads.get(userId) ?? []).filter(
    (time) => now - time < HOUR_MS,
  )
  if (recent.length >= MAX_UPLOADS_PER_HOUR) return false
  recentUploads.set(userId, [...recent, now])
  return true
}

// GET /api/v1/uploads/files/... (development only: R2 serves its own files)
// No sign-in, because <audio> and CSS backgrounds cannot send a token
if (process.env.NODE_ENV !== 'production') {
  router.use('/files', express.static(LOCAL_UPLOADS))
}

// Pseudocode: read and throw away the rest of a file we are refusing
//   Answering while it is still arriving makes proxies and browsers drop the
//   connection, so the person would never see why
//   -> give up on one bigger than any allowed file
function skipFile(req: Request): Promise<void> {
  if (req.readableEnded || req.destroyed) return Promise.resolve()
  return new Promise((resolve) => {
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_UPLOAD_BYTES.music) resolve()
    })
    req.on('end', resolve)
    req.on('close', resolve)
  })
}

function kindOf(req: Request): UploadKind | null {
  const kind = String(req.params.kind)
  return isUploadKind(kind) ? kind : null
}

// Pseudocode: unknown kind -> 404, too many this hour -> 429
//   Checked before the file is read, so nothing is held in memory for it
const checkUpload: RequestHandler = async (req, res, next) => {
  if (!kindOf(req)) {
    await skipFile(req)
    res.status(404).json({ message: 'Not found' })
  } else if (!hasUploadsLeft(userIdOf(req))) {
    await skipFile(req)
    res.status(429).json({
      message: "That's a lot of uploads. Please try again in an hour.",
    })
  } else {
    next()
  }
}

// Pseudocode: read the whole file, up to the largest size for its kind
//             (bigger -> 413, from the error handler in server.ts)
const readers = {
  picture: express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES.picture }),
  music: express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES.music }),
}

// POST /api/v1/uploads/:kind (picture or music; the body is the file)
// Pseudocode: check it really is that kind of file -> 400 if not
//             -> store it -> 201 with its link
//             -> no storage set up -> 503
router.post(
  '/:kind',
  checkJwt,
  checkUpload,
  (req, res, next) => {
    const kind = kindOf(req)
    if (kind) readers[kind](req, res, next)
    else next()
  },
  async (req, res) => {
    const kind = kindOf(req)
    const bytes: unknown = req.body
    const type =
      kind && Buffer.isBuffer(bytes) ? detectFileType(bytes, kind) : null
    if (!type || !Buffer.isBuffer(bytes)) {
      res.status(400).json({
        message:
          kind === 'music'
            ? 'Please choose an MP3, M4A or WAV file'
            : 'Please choose a picture',
      })
      return
    }
    try {
      const url = await saveFile(bytes, type, userIdOf(req))
      res.status(201).json({ url })
    } catch (error) {
      console.error(error)
      if (error instanceof StorageUnavailableError) {
        res.status(503).json({ message: 'Uploads are not available yet' })
      } else {
        res.status(500).json({ message: 'Could not save your file' })
      }
    }
  },
)

// DELETE /api/v1/uploads (the body is { url })
// Pseudocode: take back a file whose flow could not be saved
//             -> not a file this person uploaded -> 404
//             -> one of their flows uses it -> 409, and keep it
//             -> delete it -> 204
router.delete('/', checkJwt, async (req, res) => {
  const userId = userIdOf(req)
  const url: unknown = req.body?.url
  if (
    typeof url !== 'string' ||
    !UPLOAD_KINDS.some((kind) => isOwnFile(url, kind, userId))
  ) {
    res.status(404).json({ message: 'File not found' })
    return
  }
  try {
    if (await isFileInUse(url, userId)) {
      res.status(409).json({ message: 'One of your flows uses that file' })
      return
    }
    await deleteFile(url, userId)
    res.sendStatus(204)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Could not delete your file' })
  }
})

// A refused sign-in: server.ts answers it, once the file has been read
const handleRefusal: ErrorRequestHandler = async (error, req, res, next) => {
  await skipFile(req)
  next(error)
}
router.use(handleRefusal)

export default router
