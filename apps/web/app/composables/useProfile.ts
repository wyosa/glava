import type { Provider } from '#shared/providers'
import type { PictureChange } from '~/lib/types'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { sessionQuery } from '~/composables/useSession'
import { api } from '~/lib/api'
import { authClient } from '~/lib/auth'

export function useProfile() {
   const cache = useQueryCache()
   const { mutateAsync: save } = useMutation({
      // A picture that is undefined stays as it is.
      mutation: async (json: {
         name: string
         image: PictureChange | null | undefined
         banner: PictureChange | null | undefined
         handle: string | null
      }) => parseResponse(api.people.me.$put({ json })),
      onSettled: async () => {
         await Promise.all([cache.invalidateQueries({ key: sessionQuery.key }), cache.invalidateQueries({ key: ['people'] })])
      },
   })
   return { save }
}

// The ways to sign in that the person has joined to the account.
export function useAccounts() {
   const cache = useQueryCache()
   const { data: accounts, error, refetch } = useQuery({ key: ['accounts'], query: async () => authClient.listAccounts() })
   const { mutateAsync: unlink } = useMutation({
      mutation: async (accountId: string) => authClient.unlinkAccount({ accountId }),
      onSettled: async () => cache.invalidateQueries({ key: ['accounts'] }),
   })
   const link = async (provider: Provider) =>
      authClient.linkSocial({ provider, callbackURL: '/settings', errorCallbackURL: '/settings' })
   return { accounts, error, refetch, link, unlink }
}

export function useSessions() {
   const cache = useQueryCache()
   const onSettled = async () => cache.invalidateQueries({ key: ['sessions'] })
   const {
      data: sessions,
      error,
      refetch,
   } = useQuery({ key: ['sessions'], query: async () => authClient.listSessions(), staleTime: 0 })
   const { data: current } = useQuery(sessionQuery)
   const { mutateAsync: revoke } = useMutation({
      mutation: async (token: string) => authClient.revokeSession({ token }),
      onSettled,
   })
   const { mutateAsync: revokeOthers } = useMutation({ mutation: async () => authClient.revokeOtherSessions(), onSettled })
   return { sessions, error, refetch, currentToken: computed(() => current.value?.session.token), revoke, revokeOthers }
}
