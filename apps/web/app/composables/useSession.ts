import type { Provider } from '#shared/providers'
import type { Role } from '#shared/roles'
import { useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { usePlayer } from '~/composables/usePlayer'
import { useSaved } from '~/composables/useSaved'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { api } from '~/lib/api'
import { authClient } from '~/lib/auth'

// Whose books and places are on this device.
const OWNER = 'owner'

export const sessionQuery = {
   key: ['session'],
   query: async () => {
      const session = await authClient.getSession()
      await handOver(session?.user.id)
      return session
   },
   staleTime: 60_000,
}

export const providersQuery = {
   key: ['providers'],
   query: async () => parseResponse(api.providers.$get()),
}

// handOver clears the device when another person has come to it. A session may end by itself, without signOut, and then the
// books, the answers and the untold places of the one before are still here: they must not go to another account.
async function handOver(userId: string | undefined): Promise<void> {
   const owner = localStorage.getItem(OWNER)
   if (userId === undefined || userId === owner) {
      return
   }
   if (owner !== null) {
      await useSaved().removePersonal()
   }
   localStorage.setItem(OWNER, userId)
   if (owner !== null) {
      // The stores of this page still remember the other person. Nothing goes on until the app starts anew.
      window.location.reload()
      await new Promise(() => {})
   }
}

// The guard of the routes runs outside components, so it reads the same cached answer through the cache.
// Without a connection the last answer holds. If there is none, nobody knows whether the person has signed in, so it throws
// instead of saying «no».
export async function loadSession() {
   const cache = useQueryCache()
   const entry = cache.ensure(sessionQuery)
   await cache.refresh(entry).catch(() => undefined)
   const { data } = entry.state.value
   if (data === undefined) {
      throw createError({ statusCode: 503, statusMessage: 'No connection', fatal: true })
   }
   return data
}

export function useSession() {
   const { data } = useQuery(sessionQuery)
   const user = computed(() => data.value?.user)
   const role = computed(() => user.value?.role as Role | undefined)
   // Those who prepare the books.
   const isStaff = computed(() => role.value === 'admin' || role.value === 'editor')
   return { user, role, isStaff }
}

// The client of Better Auth then opens the page of the provider by itself.
export async function signIn(provider: Provider, invite?: string): Promise<void> {
   await authClient.signIn.social({
      provider,
      callbackURL: '/',
      errorCallbackURL: invite === undefined ? '/login' : `/invite/${invite}`,
      additionalData: { invite },
   })
}

export async function signOut(): Promise<void> {
   // While the session still lives: the place would stay behind for the next person.
   await Promise.all([usePlayer().leave(), useUntoldPages().sendAll()])
   await authClient.signOut()
   // The books and the places on this device belong to the one who leaves.
   await useSaved().removePersonal()
   // Another person must not see the cached answers of this one, so the app starts anew.
   window.location.assign('/')
}
