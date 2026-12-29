import type { AuthorRole } from '#shared/books'
import { yearText } from './format'
import { authorNames } from './people'

interface TitledBook {
   title: string
   year: number | null
   authors: { name: string; role: AuthorRole }[]
}

// bookTitle names a book on the tab of the browser: Фёдор Достоевский. Игрок (1866).
export function bookTitle({ title, year, authors }: TitledBook): string {
   const names = authorNames(authors)
   const dated = year === null ? title : `${title} (${yearText(year)})`
   return names === '' ? dated : `${names}. ${dated}`
}

// playingTitle names what the player plays: Глава 1 / Триумфальная арка.
export function playingTitle(chapter: string | undefined, book: string): string {
   return chapter === undefined ? book : `${chapter} / ${book}`
}
