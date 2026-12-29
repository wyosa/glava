import { createAuthClient } from 'better-auth/client'
import { adminClient, inferAdditionalFields } from 'better-auth/client/plugins'
import { accessControl, accessRoles } from '#shared/roles'

export const authClient = createAuthClient({
   plugins: [
      adminClient({ ac: accessControl, roles: accessRoles }),
      inferAdditionalFields({ user: { handle: { type: 'string', required: false, input: false } } }),
   ],
   // A refusal throws, so a query or a mutation sees it as its error.
   fetchOptions: { throw: true },
})
