import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { allow } from '../../core/access'
import { suggestCard } from '../assistant/service'
import { readEditor, saveChapters, startJob } from './service'

const chapter = z.object({
   fileId: z.string(),
   startMs: z.number().int().min(0),
   title: z.string().trim().min(1).max(200),
})

// The tools of the people who prepare a book.
export const editor = new Hono<SignedIn>()
   .use(allow('admin', 'editor'))
   .post('/books/:id/suggest', async (c) => c.json(await suggestCard(c.req.param('id'))))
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
   .post('/books/:id/job', (c) => {
      startJob(c.req.param('id'))
      return c.json({})
   })
