import type { Card } from './cards'
import { and, eq } from 'drizzle-orm'
import { plain } from '../../../shared/books'
import { found } from '../../core/errors'
import { books } from '../../core/schema'
import { readProgress } from '../library/service'
import { byAuthor, findCards, inGenre, listCards, listSeriesCards, writtenBy } from './cards'
import {
   countRatings,
   findAuthor,
   findBook,
   findSeries,
   listBookAuthors,
   listBookFiles,
   listBookGenres,
   listPublishedChapters,
} from './store'

export { listPersonalCards } from './cards'
export { listGenres } from './store'

export function browseCards(
   userId: string,
   { search, genre, author }: { search?: string; genre?: string; author?: string },
): Card[] {
   const filter = and(genre === undefined ? undefined : inGenre(genre), author === undefined ? undefined : writtenBy(author))
   if (search === undefined) {
      return listCards(userId, filter)
   }
   const words = plain(search).match(/[\p{L}\p{N}]+/gu) ?? []
   return words.length === 0 ? [] : findCards(userId, words, filter)
}

export function readBook(userId: string, id: string) {
   const { book, series } = found(findBook(id))
   const [card] = listCards(userId, eq(books.id, id))
   const people = listBookAuthors(id)
   const author = people.find(({ role }) => role === 'author')
   const inSeries = series === null ? [] : listSeriesCards(userId, series.id)
   return {
      ...book,
      series,
      authors: people,
      genres: listBookGenres(id),
      files: listBookFiles(id),
      pages: card?.pages ?? null,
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
            : listCards(userId, writtenBy(author.id)).filter(
                 (other) => !inSeries.some((same) => same.id === other.id) && other.id !== id,
              ),
   }
}

export function readSeries(userId: string, id: string) {
   return { ...found(findSeries(id)), books: listSeriesCards(userId, id) }
}

export function readAuthor(userId: string, id: string) {
   return { ...found(findAuthor(id)), books: listCards(userId, byAuthor(id)) }
}
