import type { Book } from '~/lib/types'
import { useMutation, useQuery } from '@pinia/colada'
import { useIntervalFn } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { useRefreshBooks } from '~/composables/useBooks'
import { api } from '~/lib/api'
import { t } from '~/lib/i18n'
import { inBook, soundOf, trackAt, tracksOf } from '~/lib/timeline'

const ASK_EVERY = 3000

// time is a moment of the whole book: the editor sees one scale, whatever number of files there is.
export interface EditedChapter {
   key: number
   title: string
   time: number
}

export function useChapterEditor(book: Book) {
   const refreshBooks = useRefreshBooks()
   const param = { id: book.id }
   const tracks = tracksOf(soundOf(book))

   const {
      data: state,
      error,
      refetch,
   } = useQuery({
      key: ['chapters', book.id],
      query: async () => parseResponse(api.editor.books[':id'].chapters.$get({ param })),
      staleTime: 0,
      // The first answer fills the editor, so it must not be the one of the last visit.
      gcTime: 0,
   })
   // Every change makes a new list, so that save knows whether the one it has sent is still the last.
   const chapters = shallowRef<EditedChapter[]>([])
   const isChanged = ref(false)
   let lastKey = 0

   const sorted = computed(() => [...chapters.value].sort((a, b) => a.time - b.time))
   const isWorking = computed(() => state.value?.job?.status === 'queued' || state.value?.job?.status === 'running')

   function load(): void {
      chapters.value = (state.value?.chapters ?? []).map(({ fileId, startMs, title }) => {
         lastKey += 1
         return { key: lastKey, title, time: inBook(tracks, fileId, startMs) ?? 0 }
      })
      isChanged.value = false
   }

   // The answer comes again and again while the job runs; it must not wipe what the editor has typed.
   watch(
      state,
      (next, previous) => {
         const isReady = previous?.job?.status !== 'done' && next?.job?.status === 'done'
         if (next !== undefined && (previous === undefined || (isReady && !isChanged.value))) {
            load()
         }
      },
      { immediate: true },
   )
   useIntervalFn(() => {
      if (isWorking.value) {
         void refetch()
      }
   }, ASK_EVERY)

   function add(time: number): void {
      lastKey += 1
      const title = t('chapters.numbered', { n: chapters.value.length + 1 })
      chapters.value = [...chapters.value, { key: lastKey, title, time: Math.round(time) }]
      isChanged.value = true
   }

   function change(key: number, values: Partial<EditedChapter>): void {
      const end = Math.max(0, (tracks.at(-1)?.end ?? 0) - 1000)
      chapters.value = chapters.value.map((chapter) => {
         const next = { ...chapter, ...values }
         return chapter.key === key ? { ...next, time: Math.round(Math.min(Math.max(0, next.time), end)) } : chapter
      })
      isChanged.value = true
   }

   function remove(key: number): void {
      chapters.value = chapters.value.filter((chapter) => chapter.key !== key)
      isChanged.value = true
   }

   const { mutateAsync: save } = useMutation({
      mutation: async (publish: boolean) => {
         const sent = chapters.value
         const list = sorted.value.flatMap(({ title, time }) => {
            const track = trackAt(tracks, time)
            return track === undefined ? [] : [{ fileId: track.id, startMs: time - track.start, title }]
         })
         await parseResponse(api.editor.books[':id'].chapters.$put({ param, json: { chapters: list, publish } }))
         isChanged.value = chapters.value !== sent
      },
      onSettled: async () => Promise.all([refetch(), refreshBooks()]),
   })
   const { mutateAsync: startJob } = useMutation({
      mutation: async () => parseResponse(api.editor.books[':id'].job.$post({ param })),
      onSettled: async () => refetch(),
   })

   return { state, error, refetch, chapters: sorted, isChanged, load, add, change, remove, save, startJob }
}
