// Pseudocode:
//   create the Express app
//   -> read JSON request bodies (max 8kb)
//   -> send /api/v1/sessions requests to the sessions router
//   -> send /api/v1/flows requests to the flows router
//   -> send /api/v1/uploads requests to the uploads router
//   -> any other /api path -> 404 JSON
//   -> in production, also serve the built React app from dist/, and let
//      browsers keep its built files, whose names change with each build
//      (and send index.html for any other page so refreshes work)
//   -> bad or oversized JSON -> 400/413 JSON instead of an HTML error
//   -> missing or invalid login token -> 401 JSON

import express from 'express'
import type { ErrorRequestHandler } from 'express'
import { resolve } from 'node:path'
import flowRoutes from './routes/flows'
import profileRoutes from './routes/profile'
import sessionRoutes from './routes/sessions'
import uploadRoutes from './routes/uploads'

const server = express()

server.use('/api/v1/profile', profileRoutes)
server.use(express.json({ limit: '8kb' }))
server.use('/api/v1/sessions', sessionRoutes)
server.use('/api/v1/flows', flowRoutes)
server.use('/api/v1/uploads', uploadRoutes)

// Unknown API paths get JSON, not the React app
server.use('/api', (req, res) => {
  res.status(404).json({ message: 'Not found' })
})

// In production Express also serves the built React app from dist/.
// In development Vite serves it and proxies /api here.
if (process.env.NODE_ENV === 'production') {
  const dist = resolve('dist')
  // Built files have the hash of their content in their name, so a browser
  // can keep them: a new build gets new names
  server.use(
    '/assets',
    express.static(resolve(dist, 'assets'), { immutable: true, maxAge: '1y' }),
  )
  server.use(express.static(dist))
  server.get('/{*splat}', (req, res) => {
    res.sendFile(resolve(dist, 'index.html'))
  })
}

// Bad JSON, an oversized body or a bad token: answer with JSON instead of
// an HTML page
const handleBodyError: ErrorRequestHandler = (error, req, res, next) => {
  if (error?.status === 401) {
    // Says why, such as an expired token. Never contains the token itself.
    console.info(`Sign-in refused: ${error.message}`)
    res.status(401).json({ message: 'Please sign in to do that' })
  } else if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Invalid request body' })
  } else if (error?.type === 'entity.too.large') {
    res.status(413).json({ message: 'Request too large' })
  } else {
    next(error)
  }
}
server.use(handleBodyError)

export default server
