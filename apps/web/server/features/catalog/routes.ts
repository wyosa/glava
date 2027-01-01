import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { AUTHOR_ROLES, HOLDINGS } from '../../../shared/books'
import { LANGUAGE_CODES } from '../../../shared/languages'
import { allow } from '../../core/access'
import { found } from '../../core/errors'
import { newId } from '../../core/id'
import { part } from '../../core/parts'
import { imageAddress } from '../../core/pictures'
import { deleteBookFiles } from '../files/service'
import { browseCards, countHoldings, createNamed, readAuthor, readBook, readSeries } from './service'
import {
   deleteAuthor,
   deleteBook,
   deleteNamed,
   findAuthor,
   findBook,
   listAuthors,
   listGenres,
   listSeries,
   renameNamed,
   saveBook,
   updateAuthor,
} from './store'

const name = z.string().trim().min(1).max(200)
const image = imageAddress.nullable()
const whole = (min: number, max: number) => z.number().int().min(min).max(max).nullable()

const book = z.object({
   title: name,
   description: z.string().trim().max(20_000),
   cover: image,
   age: whole(0, 18),
   year: whole(-3000, 3000),
   // Left out by an older form, it stays as it is, unless the form has a year.
   century: whole(-30, 30).optional(),
   language: z.enum(LANGUAGE_CODES).nullable(),
   series: name.nullable(),
   // Left out by an older form, it stays as it is.
   seriesNumber: z.number().min(0).max(999).nullable().optional(),
   authors: z.array(z.object({ name, role: z.enum(AUTHOR_ROLES) })).max(30),
   genres: z.array(name).max(30),
})

const wish = z.object({
   search: z.string().optional(),
   genre: z.string().optional(),
   author: z.string().optional(),
   files: z.enum(HOLDINGS).optional(),
})

const staff = allow('admin', 'editor')

export const catalog = new Hono<SignedIn>()
   .get('/catalog', allow(), zValidator('query', wish.extend(part.shape)), (c) => {
      const { from, ...wanted } = c.req.valid('query')
      return c.json(browseCards(c.get('user').id, wanted, { from }))
   })
   .get('/catalog/files', staff, (c) => c.json(countHoldings()))
   // An older version of the app asks for all the books at once.
   .get('/books', allow(), zValidator('query', wish), (c) => c.json(browseCards(c.get('user').id, c.req.valid('query')).books))
   .post('/books', staff, zValidator('json', book), (c) => {
      const id = newId()
      saveBook(id, c.req.valid('json'))
      return c.json({ id })
   })
   .get('/books/:id', allow(), (c) => c.json(readBook(c.get('user').id, c.req.param('id'))))
   .put('/books/:id', staff, zValidator('json', book), (c) => {
      found(findBook(c.req.param('id')))
      saveBook(c.req.param('id'), c.req.valid('json'))
      return c.json({})
   })
   .delete('/books/:id', staff, (c) => {
      deleteBookFiles(c.req.param('id'))
      deleteBook(c.req.param('id'))
      return c.json({})
   })

   .get('/authors', allow(), (c) => c.json(listAuthors()))
   .get('/authors/:id', allow(), zValidator('query', part), (c) =>
      c.json(readAuthor(c.get('user').id, c.req.param('id'), c.req.valid('query'))),
   )
   .put('/authors/:id', staff, zValidator('json', z.object({ name, photo: image, bio: z.string().trim().max(5000) })), (c) => {
      found(findAuthor(c.req.param('id')))
      updateAuthor(c.req.param('id'), c.req.valid('json'))
      return c.json({})
   })
   .delete('/authors/:id', staff, (c) => {
      deleteAuthor(c.req.param('id'))
      return c.json({})
   })

   .get('/genres', allow(), (c) => c.json(listGenres()))
   .get('/series', staff, (c) => c.json(listSeries()))
   .get('/series/:id', allow(), zValidator('query', part), (c) =>
      c.json(readSeries(c.get('user').id, c.req.param('id'), c.req.valid('query'))),
   )
   .post('/:kind{genres|series}', staff, zValidator('json', z.object({ name })), (c) =>
      c.json(createNamed(c.req.param('kind') as 'genres' | 'series', c.req.valid('json').name)),
   )
   .put('/:kind{genres|series}/:id', staff, zValidator('json', z.object({ name })), (c) => {
      renameNamed(c.req.param('kind') as 'genres' | 'series', c.req.param('id'), c.req.valid('json').name)
      return c.json({})
   })
   .delete('/:kind{genres|series}/:id', staff, (c) => {
      deleteNamed(c.req.param('kind') as 'genres' | 'series', c.req.param('id'))
      return c.json({})
   })
