import { createHash } from 'node:crypto'

const inlineScripts = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g
// Where Google, GitHub and Telegram keep the pictures of people.
const avatars =
   'https://*.googleusercontent.com https://avatars.githubusercontent.com https://t.me https://*.telegram.org https://*.telesco.pe'

// An EPUB is a site somebody else has made, and the reader opens it inside ours. The frames of a book inherit this
// policy: scripts run only from our own files, and pictures of a book cannot tell a stranger who reads it.
export default defineNitroPlugin((nitro) => {
   nitro.hooks.hook('render:response', (response) => {
      const html = typeof response.body === 'string' ? response.body : ''
      const hashes = [...html.matchAll(inlineScripts)].map(
         ([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
      )
      response.headers ??= {}
      response.headers['content-security-policy'] = [
         `default-src 'self'`,
         `script-src 'self' ${hashes.join(' ')}`,
         `style-src 'self' 'unsafe-inline' blob:`,
         `img-src 'self' data: blob: ${avatars}`,
         `font-src 'self' data: blob:`,
         `media-src 'self' blob:`,
         `connect-src 'self' blob:${import.meta.dev ? ' ws:' : ''}`,
         `frame-src blob:`,
         `object-src 'none'`,
         `base-uri 'none'`,
         // Safari holds the frames of a book to this line too: with 'none' no book opens there.
         `frame-ancestors 'self'`,
      ].join('; ')
   })
})
