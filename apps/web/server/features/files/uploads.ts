import { FileStore } from '@tus/file-store'
import { Server } from '@tus/server'
import { fileTypeOf } from '../../../shared/books'
import { removeUpload, UPLOAD_LIFE, uploadPath, uploadsFolder } from './disk'
import { addFile, refuseUpload } from './service'
import { hasBook } from './store'

// Big files come in parts by the tus protocol and go on after a lost connection.
export const uploads = new Server({
   path: '/api/uploads',
   relativeLocation: true,
   datastore: new FileStore({ directory: uploadsFolder, expirationPeriodInMilliseconds: UPLOAD_LIFE }),
   onUploadCreate: async (_request, { metadata }) => {
      if (!hasBook(metadata?.bookId ?? '')) {
         throw refuseUpload('Книги уже нет')
      }
      if (fileTypeOf(metadata?.name ?? '') === undefined) {
         throw refuseUpload('Подходят EPUB, MP3, M4A, M4B и AAC')
      }
      return Promise.resolve({})
   },
   onUploadFinish: async (_request, { id, size = 0, metadata }) => {
      const { bookId = '', name = '' } = metadata as Record<string, string>
      const type = fileTypeOf(name)
      const path = uploadPath(id)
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
