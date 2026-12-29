import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { RATING, STATUSES } from '../../../shared/books'
import { allow } from '../../core/access'
import { refusal } from '../../core/errors'
import { listPersonalCards } from '../catalog/service'
import { linksOf } from '../chapters/service'
import { firstText, hasBook } from '../files/service'
import { announceChange, saveReading } from '../player/service'
import { chooseText, openText, setStatus } from './service'
import { listPositions, saveRating } from './store'

const id = z.string().min(1).max(64)
const reading = z.object({
   textId: id.optional(),
   cfi: z.string().max(2000),
   percent: z.number().min(0).max(1),
   place: z.object({ section: z.number().int().min(0), at: z.number().min(0).max(1) }).optional(),
   age: z.number().int().min(0).default(0),
})
const rating = z.number().min(RATING.min).max(RATING.max).multipleOf(RATING.step)

// Everything here belongs to the person who asks: nobody names another one.
export const library = new Hono<SignedIn>()
   .use(allow())
   .use(async (c, next) => {
      await next()
      if (c.req.method !== 'GET' && c.res.ok) {
         announceChange(c.get('user').id, c.req.header('x-device'))
      }
   })
   .use('/books/:id/*', async (c, next) => {
      if (!hasBook(c.req.param('id'))) {
         throw refusal(404, 'bookGone')
      }
      await next()
   })
   .get('/books', (c) => c.json(listPersonalCards(c.get('user').id)))
   .put('/books/:id/status', zValidator('json', z.object({ status: z.enum(STATUSES).nullable() })), (c) => {
      setStatus(c.get('user').id, c.req.param('id'), c.req.valid('json').status)
      return c.json({})
   })
   .put('/books/:id/rating', zValidator('json', z.object({ value: rating.nullable() })), (c) => {
      saveRating(c.get('user').id, c.req.param('id'), c.req.valid('json').value)
      return c.json({})
   })
   .put('/books/:id/text', zValidator('json', reading), (c) =>
      c.json(saveReading(c.get('user').id, c.req.param('id'), c.req.valid('json'))),
   )
   // The text to open without a question, when the book has several.
   .put('/books/:id/chosen', zValidator('json', z.object({ textId: id.nullable() })), (c) => {
      chooseText(c.get('user').id, c.req.param('id'), c.req.valid('json').textId)
      return c.json({})
   })
   .put('/books/:id/opened', zValidator('json', z.object({ textId: id })), (c) => {
      openText(c.get('user').id, c.req.param('id'), c.req.valid('json').textId)
      return c.json({})
   })
   // Where the phrases of the recording stand in a text. Empty until the worker has found them.
   .get('/books/:id/links/:text', (c) => c.json(linksOf(c.req.param('text'))))
   // An older version of the app knows of one text, the first.
   .get('/books/:id/links', (c) => c.json(linksOf(firstText(c.req.param('id')) ?? '')))
   .get('/books/:id/positions', (c) => c.json(listPositions(c.get('user').id, c.req.param('id'))))
