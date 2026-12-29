import type { MessageKey } from '~/lib/i18n'
import type { Card } from '~/lib/types'

// What the books of the admin section are narrowed to; a missing part narrows nothing.
export interface BookFilter {
   genre?: string | undefined
   author?: string | undefined
   files?: string | undefined
}

export const FILE_FILTERS: { id: string; name: MessageKey; fits: (book: Card) => boolean }[] = [
   { id: 'text', name: 'book.hasText', fits: (book) => book.hasText },
   { id: 'audio', name: 'book.hasAudio', fits: (book) => book.hasAudio },
   { id: 'none', name: 'book.noFiles', fits: (book) => !book.hasText && !book.hasAudio },
]
