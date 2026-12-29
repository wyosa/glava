import type { ActiveJob } from '~/lib/types'
import { useQuery, useQueryCache } from '@pinia/colada'
import { useIntervalFn } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { useSession } from '~/composables/useSession'
import { api } from '~/lib/api'

const ASK_EVERY = 3000

// The books the worker is at. Only those who prepare books see it, so nobody else asks.
export function useJobs() {
   const { isStaff } = useSession()
   const { data, refresh } = useQuery(() => ({
      key: ['jobs'],
      query: async () => parseResponse(api.editor.jobs.$get()),
      enabled: isStaff.value,
      // Two grids on one page ask once.
      staleTime: ASK_EVERY / 2,
   }))
   useIntervalFn(() => {
      if (isStaff.value && data.value !== undefined && data.value.length > 0) {
         void refresh()
      }
   }, ASK_EVERY)

   const jobs = computed(() => new Map(isStaff.value ? data.value?.map((job) => [job.bookId, job]) : []))
   const jobOf = (bookId: string): ActiveJob | undefined => jobs.value.get(bookId)
   return { jobOf }
}

export function useRefreshJobs() {
   const cache = useQueryCache()
   return async () => cache.invalidateQueries({ key: ['jobs'] })
}
