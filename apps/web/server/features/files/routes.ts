import type { SignedIn } from '../../core/access'
import { existsSync, rmSync } from 'node:fs'
import { basename } from 'node:path'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { isMoving, MAX_MOVING } from '../../../shared/pictures'
import { allow } from '../../core/access'
import { found, refusal } from '../../core/errors'
import { cropFields, imageAddress } from '../../core/pictures'
import { bookKey, imageKey, storage } from '../../core/storage'
import { saveImage } from './images'
import { cutMoving, takeMoving } from './moving'
import { sendFile } from './send'
import { deleteFile } from './service'
import { findFile, setFileTitle } from './store'
import { uploads } from './uploads'

const staff = allow('admin', 'editor')
const cut = z.object({ source: imageAddress.refine(isMoving), crop: cropFields, field: z.enum(['image', 'banner']) })

export const files = new Hono<SignedIn>()
   .all('/uploads/*', staff, async (c) => uploads.handleWeb(c.req.raw))
   .all('/uploads', staff, async (c) => uploads.handleWeb(c.req.raw))
   .post('/images', allow(), async (c) => {
      const path = await saveImage(new Uint8Array(await c.req.arrayBuffer()))
      if (path === undefined) {
         throw refusal(400, 'pictureUnfit')
      }
      return c.json({ path })
   })
   // A GIF or a video for an avatar or a banner. It goes to the disk at once: in memory it could take all there is.
   .post('/moving', allow(), async (c) => {
      const size = Number(c.req.header('content-length'))
      if (!(size <= MAX_MOVING)) {
         throw refusal(400, 'movingTooBig')
      }
      const upload = storage.temporary()
      try {
         await Bun.write(upload, new Response(c.req.raw.body))
         return c.json({ path: await takeMoving(upload) })
      } finally {
         rmSync(upload, { force: true })
      }
   })
   .post('/moving/cut', allow(), zValidator('json', cut), async (c) => {
      const { source, crop, field } = c.req.valid('json')
      const path = await storage.withFile(imageKey(basename(source)), async (whole) => {
         if (!existsSync(whole)) {
            throw refusal(404, 'fileGone')
         }
         return cutMoving(whole, crop, field)
      })
      return c.json({ path })
   })
   // Open to everyone: covers and avatars stand on the public pages, and their names cannot be guessed.
   .get('/images/:name{[\\w-]+\\.\\w+}', async (c) =>
      sendFile(imageKey(c.req.param('name')), c.req.header('range'), { 'cache-control': 'public, max-age=31536000, immutable' }),
   )
   .get('/files/:id', allow(), async (c) => {
      const file = found(findFile(c.req.param('id')))
      return sendFile(bookKey(file.path), c.req.header('range'), {
         'cache-control': 'private, max-age=31536000',
         'content-disposition': `${c.req.query('download') === undefined ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      })
   })
   .put('/files/:id', staff, zValidator('json', z.object({ title: z.string().trim().max(200) })), (c) => {
      const { id } = found(findFile(c.req.param('id')))
      setFileTitle(id, c.req.valid('json').title || null)
      return c.json({})
   })
   .delete('/files/:id', staff, (c) => {
      deleteFile(found(findFile(c.req.param('id'))))
      return c.json({})
   })
