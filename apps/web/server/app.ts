import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { except } from 'hono/combine'
import { auth, enabledProviders } from './core/auth'
import { env } from './core/env'
import { refusal, writeError } from './core/errors'
import { answers } from './features/answers/routes'
import { assistant } from './features/assistant/routes'
import { catalog } from './features/catalog/routes'
import { editor } from './features/chapters/routes'
import { dev } from './features/dev/routes'
import { files } from './features/files/routes'
import { library } from './features/library/routes'
import { player } from './features/player/routes'
import { invites, people, registration } from './features/users/routes'

// Books and videos go to the disk as they come; everything else is held in memory, and nobody may fill it.
const limit = bodyLimit({
   maxSize: 10 * 1024 * 1024,
   onError: () => {
      throw refusal(413, 'bodyTooBig')
   },
})

export const app = new Hono()
   .basePath('/api')
   .use(except(['/api/uploads', '/api/uploads/*', '/api/moving'], limit))
   .get('/health', (c) => c.json({ ok: true }))
   .get('/providers', (c) => c.json(enabledProviders))
   .on(['GET', 'POST'], '/auth/*', async (c) => auth.handler(c.req.raw))
   .route('/registration', registration)
   .route('/invites', invites)
   .route('/people', people)
   // Before the library: whatever happens in the player is not a change of the library.
   .route('/my/player', player)
   .route('/my', library)
   .route('/editor', editor)
   .route('/assistant', assistant)
   .route('/answers', answers)
   .route('/', files)
   .route('/', catalog)
   .onError(writeError)

if (env.isDev) {
   app.route('/dev', dev)
}

export type App = typeof app
