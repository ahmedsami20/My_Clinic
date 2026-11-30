import bcrypt from 'bcryptjs'

const COST = 12 // ~250 ms per hash: slow enough to make brute force expensive

export const hashPassword = (plain) => bcrypt.hash(plain, COST)
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash)

// When the email does not exist we still do one bcrypt comparison, so the response time
// does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', COST)
export const verifyAgainstDummy = (plain) => bcrypt.compare(plain, DUMMY_HASH)