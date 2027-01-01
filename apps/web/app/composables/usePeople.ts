import type { MaybeRefOrGetter } from 'vue'
import type { Status } from '#shared/books'
import { useQuery } from '@pinia/colada'
import { useIntervalFn } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { useParts } from '~/composables/useParts'
import { api } from '~/lib/api'

const ASK_EVERY = 5000

// address is the id of the person or their handle.
export function usePerson(address: MaybeRefOrGetter<string>) {
   return useQuery({
      key: () => ['people', toValue(address)],
      query: async () => parseResponse(api.people[':address'].$get({ param: { address: toValue(address) } })),
      staleTime: 0,
   })
}

// What the person reads or listens to at this moment, for everybody. Without an answer nobody knows, and the last one is no
// news any more.
export function usePersonNow(address: MaybeRefOrGetter<string>) {
   const { data, error, refetch } = useQuery({
      key: () => ['people', toValue(address), 'now'],
      query: async () => parseResponse(api.people[':address'].now.$get({ param: { address: toValue(address) } })),
      staleTime: 0,
   })
   useIntervalFn(() => {
      if (document.visibilityState === 'visible') {
         void refetch()
      }
   }, ASK_EVERY)
   return computed(() => (error.value === null ? data.value?.now : null))
}

// The books of a person, for everybody.
export function usePersonShelf(shelf: () => { address: string; status: Status }, enabled: MaybeRefOrGetter<boolean>) {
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
