import { randomBytes } from 'node:crypto'

// Short enough for an address, long enough that nobody guesses it.
export function newId(): string {
   return randomBytes(12).toString('base64url')
}
