// Pseudocode:
//   load settings from .env (if there is one)
//   -> read PORT (default 3000)
//   -> start the Express server listening on that port

import 'dotenv/config'
import server from './server'

const PORT = Number(process.env.PORT) || 3000

// No host given, so Express listens on every network interface, which
// Render needs to route traffic to the app
server.listen(PORT, () => {
  console.info(`Flowstate API listening on http://localhost:${PORT}`)
})
