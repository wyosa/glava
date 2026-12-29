import type { Provider } from '../../shared/providers'
import type { Role } from '../../shared/roles'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, getOAuthState } from 'better-auth/api'
import { admin, genericOAuth } from 'better-auth/plugins'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { decodeJwt } from 'jose'
import { stubEmail } from '../../shared/providers'
import { accessControl, accessRoles } from '../../shared/roles'
import { db } from './db'
import { env } from './env'
import { newId } from './id'
import { accounts, invites, sessions, users, verifications } from './schema'
import { readSettings } from './settings'

const telegram = env.telegram && {
   ...env.telegram,
   providerId: 'telegram',
   discoveryUrl: 'https://oauth.telegram.org/.well-known/openid-configuration',
   authentication: 'basic' as const,
   scopes: ['openid', 'profile'],
   pkce: true,
   // The code is bound to this browser by PKCE and state already.
   disableIdTokenNonceBinding: true,
   // The plugin has checked the signature by now; it only cannot read a token without an email.
   getUserInfo: async ({ idToken = '' }: { idToken?: string }) => {
      const { sub = '', name, picture } = decodeJwt<{ name: string; picture?: string }>(idToken)
      return Promise.resolve({ sub, id: sub, name, image: picture, email: stubEmail('telegram', sub), emailVerified: false })
   },
}

// The sign-in of development: features/dev plays the provider.
const dev = env.isDev
   ? {
        providerId: 'dev',
        clientId: 'dev',
        clientSecret: 'dev',
        authorizationUrl: `${env.appUrl}/api/dev/authorize`,
        tokenUrl: `${env.appUrl}/api/dev/token`,
        userInfoUrl: `${env.appUrl}/api/dev/userinfo`,
     }
   : undefined

export const enabledProviders: Provider[] = [
   ...(env.google ? (['google'] as const) : []),
   ...(telegram ? (['telegram'] as const) : []),
   ...(env.github ? (['github'] as const) : []),
   ...(dev ? (['dev'] as const) : []),
]

export const isOpenInvite = (code: string) =>
   and(eq(invites.code, code), isNull(invites.usedAt), gt(invites.expiresAt, new Date()))

// One statement checks and spends the invite, so two people cannot use one link.
function spendInvite(code: string): { role: Role; createdBy: string | null } | undefined {
   return db
      .update(invites)
      .set({ usedAt: new Date() })
      .where(isOpenInvite(code))
      .returning({ role: invites.role, createdBy: invites.createdBy })
      .get()
}

const isWaiting = (userId: string): boolean =>
   db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.approved, false)))
      .get() !== undefined

export const auth = betterAuth({
   baseURL: env.appUrl,
   secret: env.authSecret,
   database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
   }),
   socialProviders: { google: env.google, github: env.github },
   plugins: [
      admin({ ac: accessControl, roles: accessRoles }),
      genericOAuth({ config: [telegram, dev].filter((config) => config !== undefined) }),
   ],
   account: {
      // A person adds another way to sign in by hand, in the profile. An equal email alone joins nothing.
      accountLinking: { disableImplicitLinking: true, allowDifferentEmails: true, trustedProviders: enabledProviders },
   },
   // The session carries the handle, so the menu knows the address of the person's own page.
   user: {
      additionalFields: {
         handle: { type: 'string', required: false, input: false },
         approved: { type: 'boolean', required: false, input: false },
      },
   },
   databaseHooks: {
      user: {
         create: {
            // The code of the invite travels with the person through the provider and brings the role.
            // Without one an account appears only where the registration is open, and only as a reader.
            before: async (user) => {
               const code = (await getOAuthState<{ invite?: unknown }>())?.invite
               const invite = typeof code === 'string' ? spendInvite(code) : undefined
               const { inviteOnly, needsApproval } = readSettings()
               if (invite === undefined && inviteOnly) {
                  throw new APIError('FORBIDDEN', { code: 'invite_required', message: 'An account needs an invite' })
               }
               // The server itself invites only the first admin, and there is nobody yet to approve them.
               const approved = !needsApproval || invite?.createdBy === null
               return { data: { ...user, role: invite?.role ?? 'user', approved } }
            },
         },
      },
      session: {
         create: {
            // Without a session nothing on the server opens, so no route has to ask about the approval.
            before: async ({ userId }) => {
               if (isWaiting(userId)) {
                  throw new APIError('FORBIDDEN', {
                     code: 'approval_pending',
                     message: 'An admin has not approved the account yet',
                  })
               }
               return Promise.resolve()
            },
         },
      },
   },
   onAPIError: { errorURL: `${env.appUrl}/login` },
   session: { expiresIn: 60 * 60 * 24 * 90 },
   // Names, pictures and handles change through our own route, which checks them. Nobody is removed, only banned: the open
   // invites of a removed admin would pass for those of the server.
   disabledPaths: ['/update-user', '/admin/update-user', '/admin/remove-user'],
   advanced: { database: { generateId: newId } },
   telemetry: { enabled: false },
})
