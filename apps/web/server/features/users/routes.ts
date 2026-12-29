import type { SignedIn } from '../../core/access'
import type { Cut } from '../catalog/service'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { ROLES } from '../../../shared/roles'
import { allow } from '../../core/access'
import { found } from '../../core/errors'
import { part } from '../../core/parts'
import { cropFields, imageAddress } from '../../core/pictures'
import { changeSettings, readSettings } from '../../core/settings'
import { listPersonalCards } from '../catalog/service'
import { changePerson, createInvite } from './service'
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

// The shelves of a person the whole internet sees. What they read now stays with them.
const OPEN_SHELVES = ['done', 'want'] as const

// The whole internet sees it, so it holds nothing but this.
function openShelf(personId: string, status: (typeof OPEN_SHELVES)[number], cut: Cut) {
   const { books, ...rest } = listPersonalCards(personId, status, cut)
   return {
      books: books.map(({ id, title, cover, coverRatio, authors, year, ownRating }) => ({
         id,
         title,
         cover,
         coverRatio,
         authors,
         year,
         ownRating,
         status,
      })),
      ...rest,
   }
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
   // The public page, by the id of the person or by their handle, with the first books of every shelf.
   .get('/:address', (c) => {
      const person = found(findPerson(c.req.param('address')))
      const done = openShelf(person.id, 'done', { from: 0 })
      const want = openShelf(person.id, 'want', { from: 0 })
      return c.json({ ...person, done: done.books, want: want.books, totals: { done: done.total, want: want.total } })
   })
   .get(
      '/:address/shelves/:status',
      zValidator('param', z.object({ address: z.string(), status: z.enum(OPEN_SHELVES) })),
      zValidator('query', part),
      (c) => {
         const { address, status } = c.req.valid('param')
         return c.json(openShelf(found(findPerson(address)).id, status, c.req.valid('query')))
      },
   )
