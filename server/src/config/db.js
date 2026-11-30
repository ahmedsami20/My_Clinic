import mongoose from 'mongoose'
import { config } from './env.js'

// Ignore unknown fields in queries / schemas instead of silently using them.
mongoose.set('strictQuery', true)
// Protects against NoSQL injection: an object like { $ne: null } sent by a client is treated as a plain value.
// (When a query genuinely needs an operator on user input, wrap it with mongoose.trusted().)
mongoose.set('sanitizeFilter', true)

mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'))
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'))

export async function connectDB() {
  // The connection string contains credentials: never log it.
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 })
  console.log(`MongoDB connected (database: ${mongoose.connection.name})`)
}

export const disconnectDB = () => mongoose.disconnect()

export const dbState = () => ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown'