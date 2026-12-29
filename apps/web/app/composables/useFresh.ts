import type { Ref } from 'vue'
import { until } from '@vueuse/core'

interface Loading {
   refetch: () => Promise<unknown>
   asyncStatus: Ref<'idle' | 'loading'>
}

// loadAnew waits for the very last answer. A request that a newer one overtakes ends too, but with the old data.
export async function loadAnew({ refetch, asyncStatus }: Loading): Promise<void> {
   await refetch()
   await until(asyncStatus).toBe('idle')
}

// useFresh is for a form that is filled once. It waits for a new answer of the server: the one in the cache may be old, and
// saving it would bring back an author or a genre somebody has deleted since.
export function useFresh(query: Loading & { error: Ref<unknown> }) {
   const isFresh = ref(false)
   async function take(): Promise<void> {
      await loadAnew(query)
      isFresh.value ||= query.error.value === null
   }
   void take()
   return { isFresh, take }
}
