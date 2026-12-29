import type { InferRequestType } from 'hono/client'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'

type Change = InferRequestType<typeof api.registration.$patch>['json']

const key = ['registration']

// How a new person gets an account.
export function useRegistration() {
   const cache = useQueryCache()

   const { data: registration, error, refetch } = useQuery({ key, query: async () => parseResponse(api.registration.$get()) })
   const change = useMutation({
      mutation: async (json: Change) => parseResponse(api.registration.$patch({ json })),
      onSettled: async () => cache.invalidateQueries({ key }),
   })
   return { registration, error, refetch, change }
}
