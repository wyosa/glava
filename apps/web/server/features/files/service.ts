import type { FileType } from '../../../shared/books'
import type { Reason } from '../../../shared/refusals'
import { readEpub } from '../../core/epub'
import { newId } from '../../core/id'
import { bookKey, storage } from '../../core/storage'
import { soundInput } from './sound'
import { deleteFileRow, insertFile, listFiles, setFileOrder } from './store'

export { firstText, hasBook, listFiles } from './store'

const byName = new Intl.Collator('ru', { numeric: true })

// refuseUpload is a refusal in the form of the upload protocol: the browser shows it and does not send the file again.
export const refuseUpload = (code: Reason['code']) =>
   Object.assign(new Error(code), { status_code: 400, body: JSON.stringify({ code } satisfies Reason) })

async function readDuration(path: string): Promise<number> {
   const wanted = ['-show_entries', 'format=duration', '-of', 'csv=p=0']
   const seconds = await Bun.$`ffprobe -v error ${wanted} ${soundInput(path)}`.text().catch(() => '')
   const duration = Math.round(Number.parseFloat(seconds) * 1000)
   if (!(duration > 0)) {
      throw refuseUpload('fileDamaged')
   }
   return duration
}

// The reader forgives more than this count does, so a book that cannot be counted is still taken.
async function countPages(path: string): Promise<number | null> {
   const epub = await readEpub(path).catch(() => undefined)
   return epub !== undefined && epub.pages > 0 ? epub.pages : null
}

interface Upload {
   path: string
   bookId: string
   type: FileType
   name: string
   size: number
}

export async function addFile({ path: upload, bookId, type, name, size }: Upload): Promise<void> {
   // When the answer to the last part is lost, the browser sends the whole file once more.
   if (listFiles(bookId, type).some((file) => file.name === name && file.size === size)) {
      return
   }
   const id = newId()
   const path = `${id}.${name.split('.').pop()?.toLowerCase()}`
   const durationMs = type === 'audio' ? await readDuration(upload) : 0
   const pages = type === 'epub' ? await countPages(upload) : null
   storage.place(upload, bookKey(path))
   try {
      insertFile({ id, bookId, type, path, name, size, durationMs, pages })
   } catch (error) {
      // Somebody has deleted the book meanwhile.
      storage.remove(bookKey(path))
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
   storage.remove(bookKey(file.path))
}

export function deleteBookFiles(bookId: string): void {
   listFiles(bookId).forEach((file) => {
      deleteFile(file)
   })
}
