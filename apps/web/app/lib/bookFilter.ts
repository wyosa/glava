import type { Card } from '~/lib/types'

// What the books of the admin section are narrowed to; a missing part narrows nothing.
export interface BookFilter {
   genre?: string | undefined
   author?: string | undefined
   files?: string | undefined
}

export const FILE_FILTERS: { id: string; name: string; fits: (book: Card) => boolean }[] = [
   { id: 'text', name: 'Есть текст', fits: (book) => book.hasText },
   { id: 'audio', name: 'Есть аудио', fits: (book) => book.hasAudio },
   { id: 'none', name: 'Нет файлов', fits: (book) => !book.hasText && !book.hasAudio },
]
