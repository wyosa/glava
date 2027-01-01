import type { Context } from 'hono'
import type { Said } from '../../../shared/answers'
import type { SignedIn } from '../../core/access'
import type { Reading } from './service'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { LONGEST_QUESTION, LONGEST_QUOTE, MOST_TURNS, RECAP_LENGTHS } from '../../../shared/answers'
import { LOCALES } from '../../../shared/locales'
import { allow } from '../../core/access'
import { reasonOf } from '../../core/errors'
import { hasModel } from '../../core/openrouter'
import { answerQuestion, explain, retell } from './service'

const share = z.number().min(0).max(1)
const section = z.number().int().min(0)
const place = z.object({ section, at: share })
const quote = z.string().trim().min(1).max(LONGEST_QUOTE)
const reading = z.object({ textId: z.string().min(1).max(64), locale: z.enum(LOCALES) })

const fragment = z.object({ quote, letters: z.object({ section, from: share, to: share }) })
const explanation = reading.extend({ ...fragment.shape, seen: place })
const question = reading.extend({
   question: z.string().trim().min(1).max(LONGEST_QUESTION),
   fragment: fragment.optional(),
   seen: place,
   turns: z.array(z.object({ question: z.string().max(LONGEST_QUOTE), answer: z.string().max(20_000) })).max(MOST_TURNS),
})
const recap = reading.extend({ until: place, length: z.enum(RECAP_LENGTHS), isAnew: z.boolean().default(false) })

const readingOf = (c: Context<SignedIn>, { textId, locale }: z.infer<typeof reading>): Reading => ({
   userId: c.get('user').id,
   bookId: c.req.param('book') ?? '',
   textId,
   locale,
})

// say sends an answer as it is written. What goes wrong before the first words is an ordinary refusal; after them the
// status is sent already, and the reason comes as the last message.
async function say(c: Context<SignedIn>, tellWith: (signal: AbortSignal) => AsyncGenerator<string>) {
   const stop = new AbortController()
   const words = tellWith(stop.signal)
   let next = await words.next()
   const response = streamSSE(c, async (stream) => {
      // Nobody reads it any more, and every further word would cost money.
      stream.onAbort(() => {
         stop.abort()
      })
      const send = async (said: Said) => stream.writeSSE({ data: JSON.stringify(said) })
      try {
         while (next.done !== true) {
            await send({ type: 'text', text: next.value })
            next = await words.next()
         }
         await send({ type: 'end' })
      } catch (error) {
         if (!stop.signal.aborted) {
            await send({ type: 'refusal', reason: reasonOf(error) })
         }
      }
   })
   // A proxy that compresses would hold the words back until it has enough of them.
   response.headers.set('cache-control', 'no-cache, no-transform')
   return response
}

// Questions of a reader about the book that is open. Everybody who may read it may ask.
export const answers = new Hono<SignedIn>()
   .use(allow())
   // Without a model the reader does not offer what it cannot do.
   .get('/', (c) => c.json({ isOn: hasModel() }))
   .post('/:book/explain', zValidator('json', explanation), async (c) => {
      const asked = c.req.valid('json')
      return say(c, (signal) => explain(readingOf(c, asked), asked, signal))
   })
   .post('/:book/question', zValidator('json', question), async (c) => {
      const asked = c.req.valid('json')
      return say(c, (signal) => answerQuestion(readingOf(c, asked), asked, signal))
   })
   .post('/:book/recap', zValidator('json', recap), async (c) => {
      const asked = c.req.valid('json')
      return say(c, (signal) => retell(readingOf(c, asked), asked, signal))
   })
