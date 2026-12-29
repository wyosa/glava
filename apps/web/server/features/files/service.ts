import type { FileType } from '../../../shared/books'
import { renameSync } from 'node:fs'
import { readEpub } from '../../core/epub'
import { newId } from '../../core/id'
import { bookPath, removeBookFile, removeUpload } from './disk'
import { deleteFileRow, insertFile, listFiles, setFileOrder } from './store'

export { hasBook, listFiles } from './store'

const byName = new Intl.Collator('ru', { numeric: true })

// refuseUpload is a refusal in the form of the upload protocol: the browser shows it and does not send the file again.
export const refuseUpload = (text: string) => Object.assign(new Error(text), { status_code: 400, body: text })

async function readDuration(path: string): Promise<number> {
   const seconds = await Bun.$`ffprobe -v error -show_entries format=duration -of csv=p=0 ${path}`.text().catch(() => '')
   const duration = Math.round(Number.parseFloat(seconds) * 1000)
   if (!(duration > 0)) {
      throw refuseUpload('Этот файл не открывается. Возможно, он повреждён')
   }
   return duration
}

// The reader forgives more than this count does, so a book that cannot be counted is still taken.
async function countPages(path: string): Promise<number | null> {
   const epub = await readEpub(path).catch(() => undefined)
   return epub !== undefined && epub.pages > 0 ? epub.pages : null
}

export async function addFile(upload: {
   path: string
   bookId: string
   type: FileType
   name: string
   size: number
}): Promise<void> {
   const { bookId, type, name, size } = upload
   // When the answer to the last part is lost, the browser sends the whole file once more.
   if (type === 'audio' && listFiles(bookId, type).some((file) => file.name === name && file.size === size)) {
      removeUpload(upload.path)
      return
   }
   const id = newId()
   const path = `${id}.${name.split('.').pop()?.toLowerCase()}`
   renameSync(upload.path, bookPath(path))

   try {
      const durationMs = type === 'audio' ? await readDuration(bookPath(path)) : 0
      const pages = type === 'epub' ? await countPages(bookPath(path)) : null
      // A book has one text: a new EPUB takes the place of the old one.
      if (type === 'epub') {
         listFiles(bookId, 'epub').forEach((old) => {
            deleteFile(old)
         })
      }
      insertFile({ id, bookId, type, path, name, size, durationMs, pages })
   } catch (error) {
      removeBookFile(path)
      throw error
   }
   // «Часть 2» goes before «Часть 10», whatever finished uploading first.
   setFileOrder(
      listFiles(bookId)
         .sort((a, b) => byName.compare(a.name, b.name))
         .map((file) => file.id),
   )
}

export function deleteFile(file: { id: string; path: string }): void {
   deleteFileRow(file.id)
   removeBookFile(file.path)
}

export function deleteBookFiles(bookId: string): void {
   listFiles(bookId).forEach((file) => {
      deleteFile(file)
   })
}
