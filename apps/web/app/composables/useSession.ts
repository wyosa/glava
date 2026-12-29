import type { Provider } from '#shared/providers'
import type { Role } from '#shared/roles'
import { useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { usePlayer } from '~/composables/usePlayer'
import { useSaved } from '~/composables/useSaved'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { api } from '~/lib/api'
import { authClient } from '~/lib/auth'

export const sessionQuery = {
   key: ['session'],
   query: async () => authClient.getSession(),
   staleTime: 60_000,
}

export const providersQuery = {
   key: ['providers'],
   query: async () => parseResponse(api.providers.$get()),
}

export const registrationQuery = {
   key: ['registration'],
   query: async () => parseResponse(api.registration.$get()),
}

// The guard of the routes runs outside components, so it reads the same cached answer through the cache.
// Without a connection nobody knows whether the person has signed in, so it throws instead of saying «no».
export async function loadSession() {
   const cache = useQueryCache()
   const state = await cache.refresh(cache.ensure(sessionQuery)).catch(() => {
      throw createError({ statusCode: 503, statusMessage: 'No connection', fatal: true })
   })
   return state.data
}

export function useSession() {
   const { data } = useQuery(sessionQuery)
   const user = computed(() => data.value?.user)
   const role = computed(() => user.value?.role as Role | undefined)
   return { user, role }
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
