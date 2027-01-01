import type { AuthorRole } from '#shared/books'
import { publishedText } from './format'
import { authorNames } from './people'

interface TitledBook {
   title: string
   year: number | null
   century: number | null
   authors: { name: string; role: AuthorRole }[]
}

// bookTitle names a book on the tab of the browser: Фёдор Достоевский. Игрок (1866).
export function bookTitle({ title, authors, ...dates }: TitledBook): string {
   const names = authorNames(authors)
   const published = publishedText(dates)
   const dated = published === undefined ? title : `${title} (${published})`
   return names === '' ? dated : `${names}. ${dated}`
}

// playingTitle names what the player plays: Глава 1 / Триумфальная арка.
export function playingTitle(chapter: string | undefined, book: string): string {
   return chapter === undefined ? book : `${chapter} / ${book}`
}
