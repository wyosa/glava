import type { AuthorRole } from '#shared/books'
import type { Language } from '#shared/languages'
import type { Book, Suggestion } from '~/lib/types'

export interface BookDraft {
   title: string
   description: string
   cover: string | null
   age: number | null
   year: number | null
   language: Language | null
   series: string | null
   seriesNumber: number | null
   authors: { name: string; role: AuthorRole }[]
   genres: string[]
}

export const emptyBook = (): BookDraft => ({
   title: '',
   description: '',
   cover: null,
   age: null,
   year: null,
   language: null,
   series: null,
   seriesNumber: null,
   authors: [],
   genres: [],
})

export function draftOf(book: Book): BookDraft {
   const { title, description, cover, age, year, language, series, seriesNumber, authors, genres } = book
   return {
      title,
      description,
      cover,
      age,
      year,
      language,
      series: series?.name ?? null,
      seriesNumber,
      authors: authors.map(({ name, role }) => ({ name, role })),
      genres: genres.map(({ name }) => name),
   }
}

// withSuggestion lays the answer of the model over the form; what the model does not know stays as it was.
export function withSuggestion(draft: BookDraft, suggestion: Suggestion): BookDraft {
   const known = Object.entries(suggestion).filter(
      ([, value]) => value !== null && value !== '' && !(Array.isArray(value) && value.length === 0),
   )
   // A cover somebody has chosen is better than the one from the file.
   return { ...draft, ...Object.fromEntries(known), cover: draft.cover ?? suggestion.cover }
}
