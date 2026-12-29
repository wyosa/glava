import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { ROLES } from '../../../shared/roles'
import { allow } from '../../core/access'
import { found } from '../../core/errors'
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
   // The public page, by the id of the person or by their handle.
   // The whole internet sees it, so it holds nothing but this.
   .get('/:address', (c) => {
      const person = found(findPerson(c.req.param('address')))
      const books = listPersonalCards(person.id).map(({ id, title, cover, authors, year, ownRating, status }) => ({
         id,
         title,
         cover,
         authors,
         year,
         ownRating,
         status,
      }))
      return c.json({
         ...person,
         done: books.filter(({ status }) => status === 'done'),
         want: books.filter(({ status }) => status === 'want'),
      })
   })
