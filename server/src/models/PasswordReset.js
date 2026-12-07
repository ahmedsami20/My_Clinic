import mongoose from 'mongoose'

/**
 * A password-reset link. The link carries a random secret; only its SHA-256 hash is stored here, so even someone who
 * can read the database cannot use a link. A link works once, until `expiresAt`, and only while it is the NEWEST one
 * of that account (asking again cancels the older links).
 * When a link is used, a second document is inserted with tokenHash = 'used:' + hash: its unique index is what stops two
 * simultaneous uses of the same link (see services/passwordReset.js).
 */
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

export const PasswordReset = mongoose.model('PasswordReset', schema)