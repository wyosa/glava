import { Buffer } from 'node:buffer'
import { Hono } from 'hono'
import { stubEmail } from '../../../shared/providers'

// A stand-in for Google and the others: whoever types a name is that person. app.ts mounts it in development only.
export const dev = new Hono()
   .get('/authorize', (c) => {
      const { redirect_uri: redirectUri = '', state = '' } = c.req.query()
      const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
      return c.html(`<!doctype html><meta name="viewport" content="width=device-width"><title>Local sign-in</title>
         <form action="${escape(redirectUri)}" style="font: 18px system-ui; max-width: 320px; margin: 20vh auto; display: grid; gap: 12px">
            <label for="code">Who is signing in? (development only)</label>
            <input id="code" name="code" required autofocus style="font: inherit; padding: 10px">
            <input type="hidden" name="state" value="${escape(state)}">
            <button style="font: inherit; padding: 10px">Sign in</button>
         </form>`)
   })
   // The token travels in a header, and a header holds no Cyrillic.
   .post('/token', async (c) =>
      c.json({
         access_token: encodeURIComponent(new URLSearchParams(await c.req.text()).get('code') ?? ''),
         token_type: 'bearer',
      }),
   )
   .get('/userinfo', (c) => {
      const name = decodeURIComponent(c.req.header('authorization')?.replace('Bearer ', '') ?? '')
      const id = Buffer.from(name).toString('hex')
      return c.json({ id, name, email: stubEmail('dev', id) })
   })
