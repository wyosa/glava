import type { Status } from '../../../shared/books'
import type { SignedIn } from '../../core/access'
import type { Card, Cut } from '../catalog/service'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { STATUSES } from '../../../shared/books'
import { ROLES } from '../../../shared/roles'
import { allow } from '../../core/access'
import { found } from '../../core/errors'
import { part } from '../../core/parts'
import { cropFields, imageAddress } from '../../core/pictures'
import { changeSettings, readSettings } from '../../core/settings'
import { findCard, listPersonalCards } from '../catalog/service'
import { activityOf } from '../player/service'
import { changePerson, createInvite, removePerson } from './service'
import { approvePerson, deleteInvite, findPerson, findPictureEdits, hasOpenInvite, listOpenInvites } from './store'

export const registration = new Hono<SignedIn>()
   // Open to everyone: the page of the sign-in tells a guest how to get an account.
   .get('/', (c) => {
      const { inviteOnly, needsApproval } = readSettings()
      return c.json({ inviteOnly, needsApproval })
   })
   // Only what has changed: a page left open since yesterday must not bring back the other setting.
   .patch(
      '/',
      allow('admin'),
      zValidator('json', z.object({ inviteOnly: z.boolean(), needsApproval: z.boolean() }).partial()),
      (c) => {
         changeSettings(c.req.valid('json'))
         return c.json({})
      },
   )

export const invites = new Hono<SignedIn>()
   .get('/', allow('admin'), (c) => c.json(listOpenInvites()))
   .post('/', allow('admin'), zValidator('json', z.object({ role: z.enum(ROLES) })), (c) =>
      c.json({ code: createInvite(c.req.valid('json').role, c.get('user').id) }),
   )
   .delete('/:code', allow('admin'), (c) => {
      deleteInvite(c.req.param('code'))
      return c.json({})
   })
   // Open to everyone: the page of the link asks whether it still works.
   .get('/:code', (c) => c.json({ open: hasOpenInvite(c.req.param('code')) }))

// No field leaves the picture as it is, null takes it off.
const picture = z.object({ path: imageAddress, source: imageAddress, crop: cropFields }).nullable().optional()

const profile = z.object({
   name: z.string().trim().min(1).max(60),
   image: picture,
   banner: picture,
   // The service checks it and tells the person what is wrong; null takes it off.
   handle: z.string().max(200).nullable().optional(),
})

// The whole internet sees it, so it holds nothing but this. How far the person has come in a book stays with them, unless they
// have dropped it.
const openBook = ({ id, title, cover, coverRatio, authors, year, century }: Card) => ({
   id,
   title,
   cover,
   coverRatio,
   authors,
   year,
   century,
})

function openShelf(personId: string, status: Status, cut: Cut) {
   const { books, ...rest } = listPersonalCards(personId, status, cut)
   return {
      books: books.map((card) => ({
         ...openBook(card),
         ownRating: card.ownRating,
         status,
         ...(status === 'dropped' && { percent: card.percent }),
      })),
      ...rest,
   }
}

function openActivity(personId: string) {
   const activity = activityOf(personId)
   if (activity === undefined) {
      return null
   }
   const card = findCard(personId, activity.bookId)
   return card === undefined ? null : { doing: activity.doing, book: openBook(card) }
}

export const people = new Hono<SignedIn>()
   .put('/me', allow(), zValidator('json', profile), (c) => {
      changePerson(c.get('user').id, c.req.valid('json'))
      return c.json({})
   })
   .get('/me/pictures', allow(), (c) => c.json(found(findPictureEdits(c.get('user').id))))
   .put('/:id/approval', allow('admin'), (c) => {
      found(approvePerson(c.req.param('id')))
      return c.json({})
   })
   .delete('/:id', allow('admin'), (c) => {
      removePerson(c.req.param('id'), c.get('user').id)
      return c.json({})
   })
   // The public page, by the id of the person or by their handle, with the first books of every shelf.
   .get('/:address', (c) => {
      const person = found(findPerson(c.req.param('address')))
      const reading = openShelf(person.id, 'reading', { from: 0 })
      const want = openShelf(person.id, 'want', { from: 0 })
      const done = openShelf(person.id, 'done', { from: 0 })
      const dropped = openShelf(person.id, 'dropped', { from: 0 })
      return c.json({
         ...person,
         reading: reading.books,
         want: want.books,
         done: done.books,
         dropped: dropped.books,
         totals: { reading: reading.total, want: want.total, done: done.total, dropped: dropped.total },
      })
   })
   // Apart from the page: whoever looks at it asks for this again and again.
   .get('/:address/now', (c) => c.json({ now: openActivity(found(findPerson(c.req.param('address'))).id) }))
   .get(
      '/:address/shelves/:status',
      zValidator('param', z.object({ address: z.string(), status: z.enum(STATUSES) })),
      zValidator('query', part),
      (c) => {
         const { address, status } = c.req.valid('param')
         return c.json(openShelf(found(findPerson(address)).id, status, c.req.valid('query')))
      },
   )
