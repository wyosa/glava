import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../core/db'
import { authors, bookAuthors, bookGenres, books, files, progress, ratings } from '../../core/schema'

const hasFile = (type: string) =>
   sql<boolean>`exists (select 1 from ${files} where ${files.bookId} = ${books.id} and ${files.type} = ${type})`.mapWith(Boolean)

const pagesOf = (id: SQLiteColumn) => sql`(select ${files.pages} from ${files} where ${files.id} = ${id})`

const authorNames = sql<string>`coalesce((
   select group_concat(${authors.name}, ', ' order by ${bookAuthors.position})
   from ${bookAuthors} join ${authors} on ${authors.id} = ${bookAuthors.authorId}
   where ${bookAuthors.bookId} = ${books.id} and ${bookAuthors.role} = 'author'), '')`

const averageRating = sql<
   number | null
>`(select round(avg(${ratings.value}), 1) from ${ratings} where ${ratings.bookId} = ${books.id})`

// The books of a grid, with the status and the rating one person gave them.
function selectCards(userId: string) {
   return db
      .select({
         id: books.id,
         title: books.title,
         cover: books.cover,
         authors: authorNames,
         year: books.year,
         seriesNumber: books.seriesNumber,
         // Of the text the person has chosen for good, of the one they read last, or of the first one.
         // Of the text the person has chosen for good, of the last one they have opened, or of the first.
         pages: sql<number | null>`coalesce(
            ${pagesOf(progress.chosenTextId)},
            ${pagesOf(progress.lastTextId)},
            (select ${files.pages} from ${files} where ${files.bookId} = ${books.id} and ${files.pages} is not null
             order by ${files.position} limit 1))`,
         hasText: hasFile('epub'),
         hasAudio: hasFile('audio'),
         durationMs: sql<number>`(select coalesce(sum(${files.durationMs}), 0) from ${files} where ${files.bookId} = ${books.id})`,
         rating: averageRating,
         ownRating: sql<number | null>`(
            select ${ratings.value} from ${ratings} where ${ratings.bookId} = ${books.id} and ${ratings.userId} = ${userId})`,
         status: progress.status,
         percent: progress.percent,
      })
      .from(books)
      .leftJoin(progress, and(eq(progress.bookId, books.id), eq(progress.userId, userId)))
      .$dynamic()
}

export type Card = Awaited<ReturnType<typeof selectCards>>[number]

export function listCards(userId: string, filter?: SQL): Card[] {
   return selectCards(userId).where(filter).orderBy(desc(books.createdAt)).all()
}

// Books nobody has numbered stand at the end, in the order they came out.
export function listSeriesCards(userId: string, seriesId: string): Card[] {
   return selectCards(userId)
      .where(eq(books.seriesId, seriesId))
      .orderBy(sql`${books.seriesNumber} is null`, asc(books.seriesNumber), asc(books.year), asc(books.title))
      .all()
}

export function listPersonalCards(userId: string): Card[] {
   return selectCards(userId)
      .where(sql`${progress.status} is not null`)
      .orderBy(desc(progress.updatedAt))
      .all()
}

export function findCards(userId: string, words: string[], filter?: SQL): Card[] {
   const match = words.map((word) => `"${word}"*`).join(' ')
   return selectCards(userId)
      .innerJoin(sql`books_fts`, sql`books_fts.book_id = ${books.id}`)
      .where(and(sql`books_fts match ${match}`, filter))
      .orderBy(sql`books_fts.rank`)
      .all()
}

export const inGenre = (genreId: string) =>
   sql`${books.id} in (select ${bookGenres.bookId} from ${bookGenres} where ${bookGenres.genreId} = ${genreId})`

export const byAuthor = (authorId: string) =>
   sql`${books.id} in (select ${bookAuthors.bookId} from ${bookAuthors} where ${bookAuthors.authorId} = ${authorId})`

// Without the books the person only translated or read aloud.
export const writtenBy = (authorId: string) =>
   sql`${books.id} in (
      select ${bookAuthors.bookId} from ${bookAuthors}
      where ${bookAuthors.authorId} = ${authorId} and ${bookAuthors.role} = 'author')`
