import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { AUTHOR_ROLES } from '../../../shared/books'
import { LOCALES } from '../../../shared/locales'
import { allow } from '../../core/access'
import { suggestCard } from '../assistant/service'
import { listActiveJobs, readEditor, saveChapters, startJob, stopJobs } from './service'

const chapter = z.object({
   fileId: z.string(),
   startMs: z.number().int().min(0),
   title: z.string().trim().min(1).max(200),
})

// The form as it is typed so far: a row that was just added has no name.
const named = z.object({
   title: z.string().trim().max(200),
   authors: z.array(z.object({ name: z.string().trim().max(200), role: z.enum(AUTHOR_ROLES) })).max(30),
   // Left out by an older app, which spoke Russian only.
   locale: z.enum(LOCALES).default('ru'),
})

// The tools of the people who prepare a book.
export const editor = new Hono<SignedIn>()
   .use(allow('admin', 'editor'))
   .post('/books/:id/suggest', zValidator('json', named), async (c) => {
      const { locale, ...book } = c.req.valid('json')
      return c.json(await suggestCard(c.req.param('id'), book, locale))
   })
   .get('/books/:id/chapters', (c) => c.json(readEditor(c.req.param('id'))))
   .put(
      '/books/:id/chapters',
      zValidator('json', z.object({ chapters: z.array(chapter).max(2000), publish: z.boolean() })),
      (c) => {
         const { chapters, publish } = c.req.valid('json')
         saveChapters(c.req.param('id'), chapters, publish)
         return c.json({})
      },
   )
   .get('/jobs', (c) => c.json(listActiveJobs()))
   .post('/books/:id/job', (c) => {
      startJob(c.req.param('id'))
      return c.json({})
   })
   .delete('/books/:id/job', (c) => {
      stopJobs(c.req.param('id'))
      return c.json({})
   })
