import type { TextPlace } from '#shared/links'
import type { Book } from '~/lib/types'
import { useQueryCache } from '@pinia/colada'
import { useLocalStorage } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { bookQuery } from '~/composables/useBooks'
import { api } from '~/lib/api'
import { isRefusal } from '~/lib/errors'
import { without } from '~/lib/records'

export interface Page {
   cfi: string
   percent: number
   place?: TextPlace
   // When the person turned to it.
   at: number
}

// The pages this device has not told the server yet, one of every book. They outlive the app: a person reads underground,
// closes it, and the place goes to the server a day later.
export const useUntoldPages = defineStore('untold-pages', () => {
   const cache = useQueryCache()
   const pages = useLocalStorage<Record<string, Page>>('reader-untold', {}, { listenToStorageChanges: false })

   function keep(bookId: string, page: Page): void {
      pages.value = { ...pages.value, [bookId]: page }
   }

   function forget(bookId: string): void {
      pages.value = without(pages.value, bookId)
   }

   // The answer changes the book this device knows, so that the player starts from the page at once.
   function apply(bookId: string, { cfi, percent }: Page, voice: { fileId: string; ms: number } | null): void {
      const book = cache.getQueryData<Book>(bookQuery(bookId).key)
      if (book?.progress) {
         const heard = voice && { audioFileId: voice.fileId, audioMs: voice.ms }
         const progress = { ...book.progress, percent, textCfi: cfi, textSection: null, textAt: null, ...heard }
         cache.setQueryData(bookQuery(bookId).key, { ...book, progress })
      }
   }

   async function send(bookId: string): Promise<void> {
      const page = pages.value[bookId]
      if (page === undefined) {
         return
      }
      const { at, ...json } = page
      const age = Math.max(0, Date.now() - at)
      try {
         const { isTaken, voice } = await parseResponse(
            api.my.books[':id'].text.$put({ param: { id: bookId }, json: { ...json, age } }, { init: { keepalive: true } }),
         )
         if (isTaken) {
            apply(bookId, page, voice)
         }
      } catch (reason) {
         // Without a connection it waits; after a refusal the book is gone.
         if (!isRefusal(reason)) {
            throw reason
         }
      }
      if (pages.value[bookId]?.at === at) {
         forget(bookId)
      }
   }

   async function sendAll(): Promise<void> {
      await Promise.allSettled(Object.keys(pages.value).map(send))
   }

   return { pages, keep, forget, send, sendAll }
})
