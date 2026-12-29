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
   bookId: string
   // An older version of the app knew of one text in a book and did not name it.
   textId?: string
   cfi: string
   percent: number
   place?: TextPlace
   // When the person turned to it.
   at: number
}

const keyOf = ({ bookId, textId }: Page) => textId ?? bookId

// An older version of the app named the book only by the key.
function readPages(text: string): Record<string, Page> {
   const pages = JSON.parse(text) as Record<string, Omit<Page, 'bookId'>>
   return Object.fromEntries(Object.entries(pages).map(([key, page]) => [key, { bookId: key, ...page }]))
}

// The pages this device has not told the server yet, one of every text. They outlive the app: a person reads underground,
// closes it, and the place goes to the server a day later.
export const useUntoldPages = defineStore('untold-pages', () => {
   const cache = useQueryCache()
   const pages = useLocalStorage<Record<string, Page>>(
      'reader-untold',
      {},
      { serializer: { read: readPages, write: (all) => JSON.stringify(all) }, listenToStorageChanges: false },
   )

   // The last page goes last: it is the place in the book.
   const pagesOf = (bookId: string) =>
      Object.values(pages.value)
         .filter((page) => page.bookId === bookId)
         .sort((a, b) => a.at - b.at)
   const lastOf = (bookId: string): Page | undefined => pagesOf(bookId).at(-1)
   const pageIn = (bookId: string, textId: string): Page | undefined =>
      pagesOf(bookId).findLast((page) => (page.textId ?? textId) === textId)

   function keep(page: Page): void {
      pages.value = { ...pages.value, [keyOf(page)]: page }
   }

   function forget(page: Page): void {
      pages.value = without(pages.value, keyOf(page))
   }

   // The answer changes the book this device knows, so that the player starts from the page at once.
   // The time is the one of the server: by a clock that runs ahead every page of another device would look old.
   function apply({ bookId, textId, cfi, percent }: Page, voice: { fileId: string; ms: number } | null, updatedAt: string): void {
      const book = cache.getQueryData<Book>(bookQuery(bookId).key)
      if (book?.progress && textId !== undefined) {
         const read = { fileId: textId, cfi, section: null, at: null, percent, updatedAt }
         // A book kept for offline by an older version of the app has no list of them.
         const known = (book.progress as Partial<typeof book.progress>).texts ?? []
         const texts = [...known.filter(({ fileId }) => fileId !== textId), read]
         const heard = voice && { audioFileId: voice.fileId, audioMs: voice.ms }
         const progress = { ...book.progress, percent, texts, lastTextId: textId, ...heard }
         cache.setQueryData(bookQuery(bookId).key, { ...book, progress })
      }
   }

   async function sendPage(page: Page): Promise<void> {
      const { at, bookId, ...json } = page
      const age = Math.max(0, Date.now() - at)
      try {
         const answer = await parseResponse(
            api.my.books[':id'].text.$put({ param: { id: bookId }, json: { ...json, age } }, { init: { keepalive: true } }),
         )
         if (answer.isTaken) {
            apply(page, answer.voice, answer.updatedAt)
         }
      } catch (reason) {
         // Without a connection it waits; after a refusal the book is gone.
         if (!isRefusal(reason)) {
            throw reason
         }
      }
      if (pages.value[keyOf(page)]?.at === at) {
         forget(page)
      }
   }

   async function send(bookId: string): Promise<void> {
      for (const page of pagesOf(bookId)) {
         await sendPage(page)
      }
   }

   async function sendAll(): Promise<void> {
      const books = new Set(Object.values(pages.value).map(({ bookId }) => bookId))
      await Promise.allSettled([...books].map(send))
   }

   return { pages, lastOf, pageIn, keep, forget, send, sendAll }
})
