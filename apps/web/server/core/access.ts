import type { Role } from '../../shared/roles'
import { createMiddleware } from 'hono/factory'
import { auth } from './auth'
import { refusal } from './errors'

export interface SignedIn {
   Variables: { user: typeof auth.$Infer.Session.user; sessionId: string }
}

// allow lets in a signed-in person with one of the roles; without roles, any signed-in person.
export function allow(...roles: Role[]) {
   return createMiddleware<SignedIn>(async (c, next) => {
      const session = await auth.api.getSession({ headers: c.req.raw.headers })
      if (session === null) {
         throw refusal(401, 'Войдите, чтобы продолжить')
      }
      if (roles.length > 0 && !roles.includes(session.user.role as Role)) {
         throw refusal(403, 'Недостаточно прав')
      }
      c.set('user', session.user)
      c.set('sessionId', session.session.id)
      await next()
   })
}
