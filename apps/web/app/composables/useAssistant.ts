import type { InferRequestType } from 'hono/client'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'

type Change = InferRequestType<typeof api.assistant.$patch>['json']

const key = ['assistant']

// How the model works for the whole library.
export function useAssistant() {
   const cache = useQueryCache()

   const { data: assistant, error, refetch } = useQuery({ key, query: async () => parseResponse(api.assistant.$get()) })
   const change = useMutation({
      mutation: async (json: Change) => parseResponse(api.assistant.$patch({ json })),
      onSettled: async () => cache.invalidateQueries({ key }),
   })
   return { assistant, error, refetch, change }
}
