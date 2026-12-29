import type { Holding } from '#shared/books'
import type { MessageKey } from '~/lib/i18n'

// What a list of books is narrowed to; a missing part narrows nothing.
export interface BookFilter {
   genre?: string | undefined
   author?: string | undefined
   files?: Holding | undefined
}

export const FILE_FILTERS: { id: Holding; name: MessageKey }[] = [
   { id: 'text', name: 'book.hasText' },
   { id: 'audio', name: 'book.hasAudio' },
   { id: 'none', name: 'book.noFiles' },
]
