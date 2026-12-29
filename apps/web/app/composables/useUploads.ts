import { Upload } from 'tus-js-client'
import { useRefreshBooks } from '~/composables/useBooks'
import { uploadRefusal } from '~/lib/errors'
import { t } from '~/lib/i18n'

const CHUNK = 16 * 1024 * 1024

interface UploadItem {
   key: string
   bookId: string
   name: string
   // From 0 to 1.
   progress: number
   error: string
}

// The uploads live outside the pages: an audiobook goes up for minutes, and the editor may open another page meanwhile.
export const useUploads = defineStore('uploads', () => {
   const refresh = useRefreshBooks()
   const items = ref<UploadItem[]>([])
   const files = new Map<string, File>()
   let queue = Promise.resolve()

   const change = (key: string, values: Partial<UploadItem>) => {
      items.value = items.value.map((item) => (item.key === key ? { ...item, ...values } : item))
   }
   const forget = (key: string) => {
      files.delete(key)
      items.value = items.value.filter((item) => item.key !== key)
   }

   async function send({ key, bookId, name }: UploadItem): Promise<void> {
      const file = files.get(key)
      if (file === undefined) {
         return
      }
      await new Promise<void>((resolve) => {
         const upload = new Upload(file, {
            endpoint: '/api/uploads',
            chunkSize: CHUNK,
            retryDelays: [0, 1000, 3000, 5000, 10_000, 20_000],
            metadata: { bookId, name },
            // The same file for another book is another upload.
            fingerprint: async () => Promise.resolve(['glava', bookId, file.name, file.size, file.lastModified].join('-')),
            removeFingerprintOnSuccess: true,
            onProgress: (sent, total) => {
               change(key, { progress: sent / total })
            },
            onSuccess: () => {
               forget(key)
               void refresh()
               resolve()
            },
            onError: (error) => {
               const refused = 'originalResponse' in error && error.originalResponse?.getStatus() === 400
               change(key, {
                  error: refused ? uploadRefusal(error.originalResponse?.getBody() ?? '') : t('errors.uploadInterrupted'),
               })
               resolve()
            },
         })
         upload
            .findPreviousUploads()
            .then(([previous]) => {
               if (previous !== undefined) {
                  upload.resumeFromPreviousUpload(previous)
               }
               upload.start()
            })
            .catch(() => {
               upload.start()
            })
      })
   }

   // One by one: files of a book sent at once only slow each other down.
   function enqueue(item: UploadItem): void {
      queue = queue.then(async () => send(item))
   }

   function add(bookId: string, picked: File[]): void {
      for (const file of picked) {
         const item = { key: `${bookId}/${file.name}/${Date.now()}`, bookId, name: file.name, progress: 0, error: '' }
         files.set(item.key, file)
         items.value.push(item)
         enqueue(item)
      }
   }

   function retry(item: UploadItem): void {
      change(item.key, { error: '' })
      enqueue(item)
   }

   return { items, add, retry, forget }
})
