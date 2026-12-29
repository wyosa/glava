import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'

// The places where the person stopped or jumped away, the last first.
export function usePositions(bookId: MaybeRefOrGetter<string>) {
   return useQuery({
      key: () => ['positions', toValue(bookId)],
      query: async () => parseResponse(api.my.books[':id'].positions.$get({ param: { id: toValue(bookId) } })),
      staleTime: 0,
   })
}
