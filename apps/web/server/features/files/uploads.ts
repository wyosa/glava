import { rmSync } from 'node:fs'
import { FileStore } from '@tus/file-store'
import { Server } from '@tus/server'
import { fileTypeOf } from '../../../shared/books'
import { storage, WEEK } from '../../core/storage'
import { addFile, refuseUpload } from './service'
import { hasBook } from './store'

export function removeUpload(path: string): void {
   rmSync(path, { force: true })
   // What the upload protocol notes about the file.
   rmSync(`${path}.json`, { force: true })
}

// Big files come in parts by the tus protocol and go on after a lost connection.
export const uploads = new Server({
   path: '/api/uploads',
   relativeLocation: true,
   // An upload nobody goes on with is refused after a week, and its file is swept away.
   datastore: new FileStore({ directory: storage.uploads, expirationPeriodInMilliseconds: WEEK }),
   onUploadCreate: async (_request, { metadata }) => {
      if (!hasBook(metadata?.bookId ?? '')) {
         throw refuseUpload('bookGone')
      }
      if (fileTypeOf(metadata?.name ?? '') === undefined) {
         throw refuseUpload('fileTypeUnfit')
      }
      return Promise.resolve({})
   },
   onUploadFinish: async (_request, { id, size = 0, metadata }) => {
      const { bookId = '', name = '' } = metadata as Record<string, string>
      const type = fileTypeOf(name)
      const path = storage.temporary(id)
      try {
         if (type !== undefined) {
            await addFile({ path, bookId, type, name, size })
         }
      } finally {
         removeUpload(path)
      }
      return {}
   },
})
