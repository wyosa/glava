import type { MaybeRefOrGetter } from 'vue'
import type { Book, EditorState } from '~/lib/types'
import { useMutation, useQuery } from '@pinia/colada'
import { useIntervalFn } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { useRefreshBooks } from '~/composables/useBooks'
import { useRefreshJobs } from '~/composables/useJobs'
import { api } from '~/lib/api'
import { t } from '~/lib/i18n'
import { idsOf, inBook, soundOf, trackAt, tracksOf } from '~/lib/timeline'

const ASK_EVERY = 3000

// time is a moment of the whole book: the editor sees one scale, whatever number of files there is.
export interface EditedChapter {
   key: number
   title: string
   time: number
}

const isAtWork = (state: EditorState | undefined) => state?.job?.status === 'queued' || state?.job?.status === 'running'

export function useChapterEditor(source: MaybeRefOrGetter<Book>) {
   const refreshBooks = useRefreshBooks()
   const refreshJobs = useRefreshJobs()
   const param = { id: toValue(source).id }
   // The book comes anew after every change of it, and mostly with the same recording.
   const tracks = computed<ReturnType<typeof tracksOf>>((known) => {
      const next = tracksOf(soundOf(toValue(source)))
      return known !== undefined && idsOf(known) === idsOf(next) ? known : next
   })

   const {
      data: state,
      error,
      refetch,
   } = useQuery({
      key: ['chapters', param.id],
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
   const isWorking = computed(() => isAtWork(state.value))

   function load(): void {
      chapters.value = (state.value?.chapters ?? []).map(({ fileId, startMs, title }) => {
         lastKey += 1
         return { key: lastKey, title, time: inBook(tracks.value, fileId, startMs) ?? 0 }
      })
      isChanged.value = false
   }

   // The answer comes again and again while the job runs; it must not wipe what the editor has typed.
   watch(
      state,
      (next, previous) => {
         // A job that was stopped halfway has found something too.
         const isReady = previous?.job?.status !== next?.job?.status && !isAtWork(next)
         if (next !== undefined && (previous === undefined || (isReady && !isChanged.value))) {
            load()
         }
      },
      { immediate: true },
   )
   // Files are uploaded and deleted beside the editor. A chapter stays where it is in its file, and goes together with it.
   watch(tracks, (next, previous) => {
      chapters.value = chapters.value.flatMap((chapter) => {
         const track = trackAt(previous, chapter.time)
         const time = track && inBook(next, track.id, chapter.time - track.start)
         return time === undefined ? [] : [{ ...chapter, time }]
      })
   })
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
      const end = Math.max(0, (tracks.value.at(-1)?.end ?? 0) - 1000)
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
            const track = trackAt(tracks.value, time)
            return track === undefined ? [] : [{ fileId: track.id, startMs: time - track.start, title }]
         })
         await parseResponse(api.editor.books[':id'].chapters.$put({ param, json: { chapters: list, publish } }))
         isChanged.value = chapters.value !== sent
      },
      onSettled: async () => Promise.all([refetch(), refreshBooks()]),
   })
   const refreshJob = async () => Promise.all([refetch(), refreshJobs()])
   const { mutateAsync: startJob } = useMutation({
      mutation: async () => parseResponse(api.editor.books[':id'].job.$post({ param })),
      onSettled: refreshJob,
   })
   const { mutateAsync: stopJob } = useMutation({
      mutation: async () => parseResponse(api.editor.books[':id'].job.$delete({ param })),
      onSettled: refreshJob,
   })

   return { state, error, refetch, chapters: sorted, isChanged, load, add, change, remove, save, startJob, stopJob }
}
