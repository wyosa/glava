import type { SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { Holding, Status } from '../../../shared/books'
import { and, asc, count, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../core/db'
import { authors, bookAuthors, bookGenres, books, files, progress, ratings, series } from '../../core/schema'
import { ratioOf } from '../files/ratio'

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
         card: {
            id: books.id,
            title: books.title,
            cover: books.cover,
            coverRatio: sql<number | null>`${books.cover}`.mapWith(ratioOf),
            authors: authorNames,
            year: books.year,
            century: books.century,
            series: series.name,
            seriesNumber: books.seriesNumber,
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
         },
         // Of the whole list, whatever part of it is read.
         total: sql<number>`count(*) over ()`,
      })
      .from(books)
      .leftJoin(series, eq(series.id, books.seriesId))
      .leftJoin(progress, and(eq(progress.bookId, books.id), eq(progress.userId, userId)))
      .$dynamic()
}

type Cards = ReturnType<typeof selectCards>
export type Card = Awaited<Cards>[number]['card']

export interface CardPart {
   books: Card[]
   total: number
   // Where the next part starts; null after the last one.
   next: number | null
}

// A few screens of the grid.
const PART = 60
const WHOLE = -1

export interface Cut {
   from: number
   size?: number
}

// Every order ends with the id: books that came in one moment would otherwise change places between two parts.
function readPart(cards: Cards, { from, size = PART }: Cut = { from: 0, size: WHOLE }): CardPart {
   const rows = cards.limit(size).offset(from).all()
   const total = rows[0]?.total ?? 0
   const next = from + rows.length
   return { books: rows.map(({ card }) => card), total, next: next < total ? next : null }
}

export function listCards(userId: string, filter?: SQL, cut?: Cut): CardPart {
   return readPart(selectCards(userId).where(filter).orderBy(desc(books.createdAt), desc(books.id)), cut)
}

// A book without a year stands in the middle of its century.
const cameOut = sql`coalesce(${books.year}, ${books.century} * 100 - sign(${books.century}) * 50)`

// Books nobody has numbered stand at the end, in the order they came out.
export function listSeriesCards(userId: string, seriesId: string, cut?: Cut): CardPart {
   const cards = selectCards(userId)
      .where(eq(books.seriesId, seriesId))
      .orderBy(sql`${books.seriesNumber} is null`, asc(books.seriesNumber), asc(cameOut), asc(books.title), asc(books.id))
   return readPart(cards, cut)
}

export function listPersonalCards(userId: string, status?: Status, cut?: Cut): CardPart {
   const cards = selectCards(userId)
      .where(status === undefined ? sql`${progress.status} is not null` : eq(progress.status, status))
      .orderBy(desc(progress.updatedAt), desc(books.id))
   return readPart(cards, cut)
}

export function countPersonalCards(userId: string): Record<Status, number> {
   const rows = db
      .select({ status: progress.status, books: count() })
      .from(progress)
      .where(eq(progress.userId, userId))
      .groupBy(progress.status)
      .all()
   const of = (status: Status) => rows.find((row) => row.status === status)?.books ?? 0
   return { want: of('want'), reading: of('reading'), done: of('done'), dropped: of('dropped') }
}

// The books of one series stand together and by their numbers, at the place of the one that fits best.
export function findCards(userId: string, words: string[], filter?: SQL, cut?: Cut): CardPart {
   const match = words.map((word) => `"${word}"*`).join(' ')
   const shelf = sql`coalesce(${books.seriesId}, ${books.id})`
   const cards = selectCards(userId)
      .innerJoin(sql`books_fts`, sql`books_fts.book_id = ${books.id}`)
      .where(and(sql`books_fts match ${match}`, filter))
      .orderBy(
         sql`min(books_fts.rank) over (partition by ${shelf})`,
         // Two series may fit equally well.
         shelf,
         sql`${books.seriesNumber} is null`,
         asc(books.seriesNumber),
         sql`books_fts.rank`,
         desc(books.createdAt),
         desc(books.id),
      )
   return readPart(cards, cut)
}

const holding: Record<Holding, SQL> = {
   text: hasFile('epub'),
   audio: hasFile('audio'),
   none: sql`not ${hasFile('epub')} and not ${hasFile('audio')}`,
}

export const holds = (what: Holding): SQL => holding[what]

export function countHoldings(): Record<Holding, number> {
   const all = (what: SQL) => sql<number>`count(*) filter (where ${what})`
   const counted = db
      .select({ text: all(holding.text), audio: all(holding.audio), none: all(holding.none) })
      .from(books)
      .get()
   return counted ?? { text: 0, audio: 0, none: 0 }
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
