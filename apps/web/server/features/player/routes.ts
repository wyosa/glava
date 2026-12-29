import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { allow } from '../../core/access'
import { close, command, enter, markAlive, report } from './service'

const id = z.string().min(1).max(64)
const ms = z.number().int().min(0)
const speed = z.number().min(0.5).max(3)
const sleep = z.object({ until: z.enum(['time', 'chapter']), at: z.number() }).nullable()

const commands = z.discriminatedUnion('do', [
   z.object({ do: z.enum(['play', 'pause', 'take']) }),
   z.object({ do: z.literal('goTo'), ms }),
   z.object({ do: z.literal('skip'), ms: z.number() }),
   z.object({ do: z.literal('speed'), speed }),
   z.object({ do: z.literal('sleep'), sleep }),
])

const reports = z.object({
   n: z.number().int(),
   bookId: id,
   fileId: id,
   ms,
   age: ms,
   isPlaying: z.boolean(),
   speed,
   sleep,
   keep: z.boolean(),
   claims: z.boolean(),
   continues: z.boolean(),
})

// The player of the person who asks: every device of theirs sees it and rules it.
export const player = new Hono<SignedIn>()
   .use(allow())
   .get('/events', zValidator('query', z.object({ device: id, name: z.string().max(60) })), (c) => {
      const { device, name } = c.req.valid('query')
      const response = streamSSE(c, async (stream) => {
         const { promise: end, resolve } = Promise.withResolvers<void>()
         stream.onAbort(resolve)
         const leave = enter(
            c.get('user').id,
            { id: device, name, session: c.get('sessionId') },
            (message) => void stream.writeSSE({ data: JSON.stringify(message) }),
            resolve,
         )
         await end
         leave()
      })
      // A proxy that compresses would hold the messages back until it has enough of them.
      response.headers.set('cache-control', 'no-cache, no-transform')
      return response
   })
   // The answer to a ping. It passes the check of the session, so a device signed out from afar stops hearing the player.
   .put('/alive', (c) => {
      markAlive(c.get('user').id, c.req.header('x-device') ?? '')
      return c.json({})
   })
   .put('/', zValidator('json', reports), (c) =>
      c.json({ playback: report(c.get('user').id, c.req.header('x-device') ?? '', c.req.valid('json')) }),
   )
   .delete('/', (c) => {
      close(c.get('user').id, c.req.header('x-device') ?? '')
      return c.json({})
   })
   .post('/commands', zValidator('json', z.object({ to: id, command: commands })), (c) => {
      const { to, command: asked } = c.req.valid('json')
      command(c.get('user').id, to, asked)
      return c.json({})
   })
