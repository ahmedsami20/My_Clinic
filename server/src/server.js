import { config } from './config/env.js' // must be first: loads and validates .env
import './models/index.js' // registers the models (User, Doctor, Appointment)
import app from './app.js'
import { connectDB, disconnectDB } from './config/db.js'

async function main() {
  await connectDB()

  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}/api (${config.env})`)
  })

  // Graceful shutdown: stop accepting requests, close the DB, then exit.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`)
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', config.isProd ? reason?.name : reason)
})

main().catch((err) => {
  console.error('Failed to start:', err.message)
  process.exit(1)
})