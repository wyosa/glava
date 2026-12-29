import type { MaybeRefOrGetter } from 'vue'
import type { TextPlace } from '#shared/links'
import type { ReaderLook } from '~/lib/readerLook'
import type { Book } from '~/lib/types'
import { useQuery } from '@pinia/colada'
import { useDebounceFn, useEventListener, useLocalStorage } from '@vueuse/core'
import { linkAt } from '#shared/links'
import { useBook, useRefreshBooks } from '~/composables/useBooks'
import { useSaved } from '~/composables/useSaved'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { useUntoldPlaces } from '~/composables/useUntoldPlaces'
import { useLinks } from '~/composables/useVoice'
import { fileUrl } from '~/lib/files'
import { defaultLook } from '~/lib/readerLook'

const SAVE_AFTER = 1000

// The look of the text is the same for every book on this device. Another window may still run an older version of the
// app and write a look without the newer settings.
export function useReaderLook() {
   return useLocalStorage<ReaderLook>('reader-look', defaultLook, {
      serializer: {
         read: (text) => ({ ...defaultLook, ...(JSON.parse(text) as Partial<ReaderLook>) }),
         write: (look) => JSON.stringify(look),
      },
   })
}

export function useEpub(id: MaybeRefOrGetter<string | undefined>) {
   const saved = useSaved()
   async function load(file: string): Promise<Blob> {
      const response = await fetch(fileUrl(file))
      if (!response.ok) {
         throw new Error(`The book answered ${response.status}`)
      }
      return response.blob()
   }
   return useQuery({
      key: () => ['epub', toValue(id) ?? ''],
      query: async () => {
         const file = toValue(id) ?? ''
         // The reader tells the kinds of books apart by the name.
         return new File([(await saved.read(file).catch(() => undefined)) ?? (await load(file))], 'book.epub')
      },
      enabled: () => toValue(id) !== undefined,
      // A file never changes: another one gets another id.
      staleTime: Infinity,
   })
}

function toldPlace(progress: Book['progress'] | undefined): string | TextPlace | null {
   const { textCfi = null, textSection = null, textAt = null } = progress ?? {}
   return textSection === null || textAt === null ? textCfi : { section: textSection, at: textAt }
}

// useTextPosition keeps the last place shown and sends it a moment after the pages stop turning, and it goes where another
// device of the person has turned them.
export function useTextPosition(bookId: string, goTo: (cfi: string) => Promise<unknown>) {
   const refreshBooks = useRefreshBooks()
   const pages = useUntoldPages()
   const places = useUntoldPlaces()
   const { data: book, refetch } = useBook(bookId)
   const { data: links, refresh: refreshLinks } = useLinks(book)
   // The places of this device: the server repeats them, and that is no reason to go back.
   const own = new Set<string>()
   // What the server has said last. Without a network an older answer comes back from the cache.
   let known = { cfi: null as string | null, at: '' }
   // How many jumps after another device are not over yet.
   let following = 0
   let isOpening = true

   // The last place in the book, whether it was read or heard, on this device or on another one.
   function lastPlace(): string | TextPlace | null {
      return untoldPlace() ?? toldPlace(book.value?.progress)
   }

   function untoldPlace(): string | TextPlace | undefined {
      const page = pages.pages[bookId]
      const heard = places.places[bookId]
      const isHeardLast = heard !== undefined && (page === undefined || heard.at > page.at)
      return (isHeardLast ? linkAt(links.value ?? [], heard) : undefined) ?? page?.cfi
   }

   // The book may be known from yesterday, and opening it at yesterday's page would save that page anew. What was read
   // without a network goes to the server first: its answer is then the last word of all the devices.
   const start = shallowRef<string | TextPlace | null>()
   async function findStart(): Promise<void> {
      await pages.send(bookId).catch(() => undefined)
      await refetch()
      await refreshLinks()
      start.value = lastPlace()
   }
   void findStart()

   // turnedElsewhere is the page another device has turned to, if the answer of the server tells of one.
   function turnedElsewhere(progress: Book['progress'] | undefined): string | undefined {
      const { textCfi: cfi = null, textSection = null, updatedAt = '' } = progress ?? {}
      const isNews = updatedAt > known.at && cfi !== known.cfi
      if (updatedAt > known.at) {
         known = { cfi, at: updatedAt }
      }
      return isNews && start.value !== undefined && cfi !== null && textSection === null && !own.has(cfi) ? cfi : undefined
   }

   watch(
      () => book.value?.progress,
      async (progress) => {
         const cfi = turnedElsewhere(progress)
         if (cfi !== undefined) {
            pages.forget(bookId)
            following += 1
            // A book that is still opening opens at the new place anyway.
            await goTo(cfi).catch(() => undefined)
            following -= 1
         }
      },
      { immediate: true },
   )

   // Without a connection the page waits on the device, see useUntoldPages.
   const send = async () => pages.send(bookId).catch(() => undefined)
   const sendLater = useDebounceFn(send, SAVE_AFTER)

   useEventListener(window, 'pagehide', () => void send())
   onBeforeUnmount(async () => {
      await send()
      await refreshBooks()
   })

   function save(cfi: string, percent: number, place?: TextPlace): void {
      const isKnown = following > 0 || (isOpening && start.value !== null)
      isOpening = false
      // A page of this screen begins a little earlier than the place in it. Saved from here, a place of another device
      // would slide back.
      if (!isKnown) {
         own.add(cfi)
         pages.keep(bookId, { cfi, percent, place, at: Date.now() })
         void sendLater()
      }
   }
   return { start, save }
}
