import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { useParts } from '~/composables/useParts'
import { api } from '~/lib/api'

// address is the id of the person or their handle.
export function usePerson(address: MaybeRefOrGetter<string>) {
   return useQuery({
      key: () => ['people', toValue(address)],
      query: async () => parseResponse(api.people[':address'].$get({ param: { address: toValue(address) } })),
      staleTime: 0,
   })
}

// The books of a person, for everybody. What they read now is not among them.
export function usePersonShelf(shelf: () => { address: string; status: 'done' | 'want' }, enabled: MaybeRefOrGetter<boolean>) {
   return useParts(() => {
      const param = shelf()
      return {
         key: ['people', param.address, 'shelf', param.status],
         load: async (query) => parseResponse(api.people[':address'].shelves[':status'].$get({ param, query })),
         enabled: toValue(enabled),
         staleTime: 0,
      }
   })
}
