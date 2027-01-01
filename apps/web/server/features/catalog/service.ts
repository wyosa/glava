import type { Holding } from '../../../shared/books'
import type { Card, CardPart, Cut } from './cards'
import { and, eq, ne, sql } from 'drizzle-orm'
import { wordsOf } from '../../../shared/books'
import { found, refusal } from '../../core/errors'
import { books } from '../../core/schema'
import { readProgress } from '../library/service'
import { byAuthor, findCards, holds, inGenre, listCards, listSeriesCards, writtenBy } from './cards'
import {
   addNamed,
   countRatings,
   findAuthor,
   findBook,
   findSeries,
   listBookAuthors,
   listBookFiles,
   listBookGenres,
   listPublishedChapters,
} from './store'

export { countHoldings, countPersonalCards, listPersonalCards } from './cards'
export type { Card, Cut } from './cards'
export { listGenres } from './store'

interface Wish {
   search?: string | undefined
   genre?: string | undefined
   author?: string | undefined
   files?: Holding | undefined
}

export function browseCards(userId: string, { search, genre, author, files }: Wish, cut?: Cut): CardPart {
   const filter = and(
      genre === undefined ? undefined : inGenre(genre),
      author === undefined ? undefined : writtenBy(author),
      files === undefined ? undefined : holds(files),
   )
   if (search === undefined) {
      return listCards(userId, filter, cut)
   }
   const words = wordsOf(search)
   return words.length === 0 ? { books: [], total: 0, next: null } : findCards(userId, words, filter, cut)
}

export const findCard = (userId: string, id: string): Card | undefined => listCards(userId, eq(books.id, id)).books[0]

// The page of a book shows one line of the other books of its author, and no screen has room for more than this.
const LINE = 24

export function readBook(userId: string, id: string) {
   const { book, series } = found(findBook(id))
   const card = findCard(userId, id)
   const people = listBookAuthors(id)
   const author = people.find(({ role }) => role === 'author')
   const inSeries = series === null ? [] : listSeriesCards(userId, series.id).books
   return {
      ...book,
      series,
      authors: people,
      genres: listBookGenres(id),
      files: listBookFiles(id),
      pages: card?.pages ?? null,
      coverRatio: card?.coverRatio ?? null,
      chapters: listPublishedChapters(id),
      rating: card?.rating ?? null,
      ratings: countRatings(id),
      ownRating: card?.ownRating ?? null,
      progress: readProgress(userId, id),
      // All the books of the series, this one too: the page shows its place among them.
      inSeries,
      more:
         author === undefined
            ? []
            : listCards(
                 userId,
                 and(
                    writtenBy(author.id),
                    ne(books.id, id),
                    series === null ? undefined : sql`${books.seriesId} is not ${series.id}`,
                 ),
                 { from: 0, size: LINE },
              ).books,
   }
}

export function readSeries(userId: string, id: string, cut: Cut) {
   return { ...found(findSeries(id)), ...listSeriesCards(userId, id, cut) }
}

export function readAuthor(userId: string, id: string, cut: Cut) {
   return { ...found(findAuthor(id)), ...listCards(userId, byAuthor(id), cut) }
}

// A book takes a known name for the same one, so a second row with it would never get a book.
export function createNamed(kind: 'genres' | 'series', name: string): { id: string } {
   const added = addNamed(kind, name)
   if ('taken' in added) {
      throw refusal(409, 'nameTaken', { name: added.taken })
   }
   return added
}
