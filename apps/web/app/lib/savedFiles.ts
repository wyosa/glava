import type { FileType } from '#shared/books'
import type { CardLike } from '~/lib/types'

// The files of books that stay on this device. They lie in the database of the browser in parts: a part is small enough
// for the memory of a phone, and a download that breaks goes on from the last one. Put together, the parts make a file the
// player reads from the disk piece by piece.
export const PART = 4 * 1024 * 1024

export interface SavedFile {
   id: string
   bookId: string
   type: FileType
   size: number
   mime: string
   isWhole: boolean
}

export type SavedCard = CardLike

type Store = 'files' | 'parts' | 'books'

// The browser would not keep a file, though there is room for it: Safari does so in a private window.
export class KeepError extends Error {}

const answerOf = async <T>(request: IDBRequest<T>) =>
   new Promise<T>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new KeepError())
   })

let opened: Promise<IDBDatabase> | undefined
async function open(): Promise<IDBDatabase> {
   opened ??= (async () => {
      const request = indexedDB.open('glava', 1)
      request.onupgradeneeded = () => {
         request.result.createObjectStore('files', { keyPath: 'id' })
         request.result.createObjectStore('books', { keyPath: 'id' })
         request.result.createObjectStore('parts')
      }
      const db = await answerOf(request)
      // The next version of the app cannot change the database while this one holds it.
      db.onversionchange = () => {
         db.close()
         opened = undefined
      }
      // The browser closes it by itself when it wants, on a phone that sleeps for one.
      db.onclose = () => {
         opened = undefined
      }
      return db
   })()
   opened.catch(() => {
      opened = undefined
   })
   return opened
}

// The database gives back what was put there, and T is the word for it.
async function read<T>(store: Store, ask: (objects: IDBObjectStore) => IDBRequest): Promise<T> {
   return answerOf(ask((await open()).transaction(store).objectStore(store)) as IDBRequest<T>)
}

// write resolves when everything is on the disk, and fails when the disk is full.
async function write(stores: Store[], change: (transaction: IDBTransaction) => void): Promise<void> {
   const transaction = (await open()).transaction(stores, 'readwrite')
   return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new KeepError())
      change(transaction)
   })
}

// The keys of parts are pairs, and an empty list is more than any number.
const partsOf = (id: string) => IDBKeyRange.bound([id], [id, []])

export const listSavedFiles = async () => read<SavedFile[]>('files', (files) => files.getAll())
export const listSavedCards = async () => read<SavedCard[]>('books', (books) => books.getAll())
export const listParts = async (id: string) =>
   (await read<[string, number][]>('parts', (parts) => parts.getAllKeys(partsOf(id)))).map(([, n]) => n)

export async function saveFile(file: SavedFile, card?: SavedCard): Promise<void> {
   await write(['files', 'books'], (transaction) => {
      transaction.objectStore('files').put(file)
      if (card !== undefined) {
         transaction.objectStore('books').put(card)
      }
   })
}

export async function savePart(id: string, n: number, part: Blob): Promise<void> {
   await write(['parts'], (transaction) => {
      transaction.objectStore('parts').put(part, [id, n])
   })
}

export async function removeFiles(ids: string[], bookId?: string): Promise<void> {
   await write(['files', 'parts', 'books'], (transaction) => {
      for (const id of ids) {
         transaction.objectStore('files').delete(id)
         transaction.objectStore('parts').delete(partsOf(id))
      }
      if (bookId !== undefined) {
         transaction.objectStore('books').delete(bookId)
      }
   })
}

export async function readSaved({ id, mime }: SavedFile): Promise<Blob> {
   return new Blob(await read<Blob[]>('parts', (parts) => parts.getAll(partsOf(id))), { type: mime })
}

export async function removeEverySaved(): Promise<void> {
   await write(['files', 'parts', 'books'], (transaction) => {
      for (const store of ['files', 'parts', 'books'] as const) {
         transaction.objectStore(store).clear()
      }
   })
}
