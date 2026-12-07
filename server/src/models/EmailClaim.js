import mongoose from 'mongoose'

/**
 * "This e-mail is already being sent / was sent": one document per e-mail, with a UNIQUE key such as
 * '<appointmentId>:reminder:<date>:<time>'. Inserting the key first and sending second means that two servers (or two
 * overlapping runs of the reminder job) can never e-mail the same reminder twice: the second insert is refused by the
 * database. A moved appointment has a different key, so it gets a new reminder.
 */
const schema = new mongoose.Schema({ key: { type: String, required: true, unique: true } }, { timestamps: { createdAt: true, updatedAt: false } })

export const EmailClaim = mongoose.model('EmailClaim', schema)