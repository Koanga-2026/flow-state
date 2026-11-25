import server from './server'

const PORT = Number(process.env.PORT) || 3000

server.listen(PORT, () => {
  console.info(`Flowstate API listening on http://localhost:${PORT}`)
})
