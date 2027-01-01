import type { FileType } from '#shared/books'
import type { SavedCard, SavedFile } from '~/lib/savedFiles'
import type { Book } from '~/lib/types'
import { useEventListener } from '@vueuse/core'
import { STATUSES } from '#shared/books'
import { textsOf } from '~/lib/bookTexts'
import { clearCaches, keepAnswers, removeEveryCache } from '~/lib/caches'
import { fileUrl } from '~/lib/files'
import { t } from '~/lib/i18n'
import { sum } from '~/lib/numbers'
import { isPocketApp } from '~/lib/ownDevice'
import { authorNames } from '~/lib/people'
import {
   KeepError,
   listParts,
   listSavedCards,
   listSavedFiles,
   PART,
   readSaved,
   removeEverySaved,
   removeFiles,
   saveFile,
   savePart,
} from '~/lib/savedFiles'

// The places the server does not know yet.
const PERSONAL = ['reader-untold', 'player-untold']

// What the app opens with.
const LISTS = [
   '/api/auth/get-session',
   '/api/catalog',
   '/api/genres',
   '/api/authors',
   '/api/my/books',
   '/api/my/shelves',
   ...STATUSES.map((status) => `/api/my/shelves/${status}`),
]

const bookAddress = (id: string) => `/api/books/${id}`
const linksAddress = (id: string, textId: string) => `/api/my/books/${id}/links/${textId}`

const cardOf = ({ id, title, cover, coverRatio, authors, year, century, files }: Book): SavedCard => ({
   id,
   title,
   cover,
   coverRatio,
   authors: authorNames(authors),
   year,
   century,
   hasText: files.some(({ type }) => type === 'epub'),
   hasAudio: files.some(({ type }) => type === 'audio'),
})

// The answer of the server that the file is no more: there is nothing to try again.
class GoneError extends Error {}

function problemText(reason: unknown): string {
   if (reason instanceof DOMException && reason.name === 'QuotaExceededError') {
      return t('saved.noSpace')
   }
   return reason instanceof KeepError || (reason instanceof DOMException && reason.name === 'UnknownError')
      ? t('saved.blocked')
      : t('saved.interrupted')
}

// The books that stay on this device. The downloads live outside the pages: an audiobook takes minutes.
export const useSaved = defineStore('saved', () => {
   const files = shallowRef<SavedFile[]>([])
   const cards = shallowRef<SavedCard[]>([])
   // How many bytes of an unfinished file are here.
   const got = shallowRef<Record<string, number>>({})
   const problem = ref('')
   // The player asks for an address and cannot wait: an iPhone starts the sound only at once after a tap.
   const urls = new Map<string, string>()
   let current: { id: string; stop: AbortController } | undefined

   const isSupported = 'indexedDB' in window
   // A computer is rarely without a network, and on an iPhone the app does not see what Safari has saved.
   const canSave = isSupported && isPocketApp()
   const change = (file: SavedFile) => {
      files.value = [...files.value.filter(({ id }) => id !== file.id), file]
   }

   async function address(file: SavedFile): Promise<void> {
      if (file.type === 'audio') {
         urls.set(file.id, URL.createObjectURL(await readSaved(file)))
      }
   }

   const ready = (async () => {
      if (!isSupported) {
         return
      }
      files.value = await listSavedFiles()
      cards.value = await listSavedCards()
      for (const file of files.value) {
         if (file.isWhole) {
            await address(file)
         } else {
            count(file, (await listParts(file.id)).length)
         }
      }
      void load()
   })().catch(console.error)

   function count({ id, size }: SavedFile, parts: number): void {
      got.value = { ...got.value, [id]: Math.min(size, parts * PART) }
   }

   async function loadFile(file: SavedFile): Promise<void> {
      const stop = new AbortController()
      current = { id: file.id, stop }
      const have = new Set(await listParts(file.id))
      for (let n = 0; n * PART < file.size; n += 1) {
         if (have.has(n)) {
            continue
         }
         const end = Math.min(file.size, (n + 1) * PART)
         const response = await fetch(fileUrl(file.id), {
            headers: { range: `bytes=${n * PART}-${end - 1}` },
            cache: 'no-store',
            signal: stop.signal,
         })
         if (response.status === 404) {
            throw new GoneError()
         }
         const part = await response.blob()
         if (response.status !== 206 || part.size !== end - n * PART) {
            throw new Error(`A part of the file answered ${response.status}`)
         }
         await savePart(file.id, n, part)
         have.add(n)
         stop.signal.throwIfAborted()
         count(file, have.size)
      }
      const whole = { ...file, isWhole: true }
      await saveFile(whole)
      await address(whole)
      if (stop.signal.aborted) {
         // Deleted in this very moment, so what has just been written goes too.
         urls.delete(file.id)
         await removeFiles([file.id])
         stop.signal.throwIfAborted()
      }
      change(whole)
   }

   // load goes through what is not here yet, one file after another. It stops at the first failure: a lost network fails
   // them all.
   async function load(): Promise<void> {
      const next = files.value.find(({ isWhole }) => !isWhole)
      if (current !== undefined || next === undefined) {
         return
      }
      problem.value = ''
      try {
         await loadFile(next)
      } catch (reason) {
         if (reason instanceof GoneError) {
            await drop([next.id])
         } else if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
            problem.value = problemText(reason)
            return
         }
      } finally {
         current = undefined
      }
      void load()
   }
   useEventListener(window, 'online', () => void load())
   useEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible') {
         void load()
      }
   })

   // save puts a kind of files of the book in line. The page of the book comes first: without it the files are of no use.
   async function save(book: Book, type: FileType): Promise<void> {
      await ready
      const links = textsOf(book).map((text) => linksAddress(book.id, text.id))
      await keepAnswers([...LISTS, bookAddress(book.id), ...links], book.cover)
      const card = cardOf(book)
      for (const { id, size } of book.files.filter((file) => file.type === type)) {
         if (files.value.every((file) => file.id !== id)) {
            const file = { id, bookId: book.id, type, size, mime: type === 'epub' ? 'application/epub+zip' : '', isWhole: false }
            file.mime ||= await audioType(id)
            await saveFile(file, card)
            change(file)
         }
      }
      cards.value = [...cards.value.filter(({ id }) => id !== book.id), card]
      // Without this the browser may throw the books away when the disk is nearly full.
      void navigator.storage?.persist().catch(() => undefined)
      void load()
   }

   // An iPhone refuses a file from the disk that does not say what it is.
   async function audioType(id: string): Promise<string> {
      const response = await fetch(fileUrl(id), { headers: { range: 'bytes=0-0' }, cache: 'no-store' })
      return response.headers.get('content-type') ?? 'audio/mpeg'
   }

   async function drop(ids: string[]): Promise<void> {
      if (current !== undefined && ids.includes(current.id)) {
         current.stop.abort()
      }
      const gone = files.value.filter(({ id }) => ids.includes(id))
      files.value = files.value.filter(({ id }) => !ids.includes(id))
      cards.value = cards.value.filter(({ id }) => files.value.some(({ bookId }) => bookId === id))
      // The player may still read from the address, so it is not revoked and goes with the page.
      ids.forEach((id) => urls.delete(id))
      for (const { id, bookId } of gone) {
         await removeFiles([id], files.value.some((file) => file.bookId === bookId) ? undefined : bookId)
      }
   }

   async function remove(bookId: string, type?: FileType): Promise<void> {
      await ready
      await drop(files.value.filter((file) => file.bookId === bookId && (type ?? file.type) === file.type).map(({ id }) => id))
   }

   // tidy forgets the files an editor has replaced: the book does not name them any more.
   async function tidy(book: Book): Promise<void> {
      await ready
      const old = files.value.filter(({ bookId, id }) => bookId === book.id && book.files.every((file) => file.id !== id))
      if (old.length > 0) {
         await drop(old.map(({ id }) => id))
      }
   }

   function stateOf(book: Book, type: FileType) {
      const own = book.files.filter((file) => file.type === type)
      const here = own.flatMap(({ id }) => files.value.filter((file) => file.id === id))
      return {
         size: sum(own.map(({ size }) => size)),
         got: sum(here.map(({ id, size, isWhole }) => (isWhole ? size : (got.value[id] ?? 0)))),
         isSaved: own.length > 0 && here.length === own.length && here.every(({ isWhole }) => isWhole),
         isLoading: here.some(({ isWhole }) => !isWhole),
      }
   }

   const sizeOf = (bookId: string) =>
      sum(
         files.value
            .filter((file) => file.bookId === bookId)
            .map(({ id, size, isWhole }) => (isWhole ? size : (got.value[id] ?? 0))),
      )

   const urlOf = (id: string) => urls.get(id) ?? fileUrl(id)

   async function read(id: string): Promise<Blob | undefined> {
      await ready
      const file = files.value.find((one) => one.id === id && one.isWhole)
      return file && readSaved(file)
   }

   async function clearCache(): Promise<void> {
      const kept = new Set([
         '/api/auth/get-session',
         ...cards.value.flatMap(({ id, cover }) => [bookAddress(id), cover ?? '']),
         ...files.value.filter(({ type }) => type === 'epub').map(({ id, bookId }) => linksAddress(bookId, id)),
      ])
      await clearCaches((path) => kept.has(path))
   }

   async function removeBooks(): Promise<void> {
      await ready
      current?.stop.abort()
      files.value = []
      cards.value = []
      if (isSupported) {
         await removeEverySaved()
      }
   }

   // removePersonal is for the next person at this device. How the text looks is not a secret and stays.
   async function removePersonal(): Promise<void> {
      await removeBooks()
      await clearCaches(() => false)
      PERSONAL.forEach((name) => localStorage.removeItem(name))
   }

   // removeEverything leaves the device as it was before the first visit. The account is on the server and stays.
   async function removeEverything(): Promise<void> {
      await removeBooks()
      await removeEveryCache()
      localStorage.clear()
   }

   return {
      canSave,
      cards,
      problem,
      save,
      remove,
      tidy,
      stateOf,
      sizeOf,
      urlOf,
      read,
      clearCache,
      removePersonal,
      removeEverything,
   }
})
