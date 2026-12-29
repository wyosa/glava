import type { SignedIn } from '../../core/access'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { LOCALES } from '../../../shared/locales'
import { allow } from '../../core/access'
import { changeSettings, readSettings } from '../../core/settings'

// How the model works for the whole library.
export const assistant = new Hono<SignedIn>()
   .use(allow('admin'))
   .get('/', (c) => {
      const { cardLocale } = readSettings()
      return c.json({ cardLocale })
   })
   .patch('/', zValidator('json', z.object({ cardLocale: z.enum(LOCALES).nullable() })), (c) => {
      changeSettings(c.req.valid('json'))
      return c.json({})
   })
