import type { AuthorRole } from '../../../shared/books'
import type { Language } from '../../../shared/languages'
import { asc, count, eq, sql } from 'drizzle-orm'
import { plain } from '../../../shared/books'
import { db } from '../../core/db'
import { newId } from '../../core/id'
import { authors, bookAuthors, bookGenres, books, chapters, files, genres, progress, ratings, series } from '../../core/schema'

interface BookInput {
   title: string
   description: string
   cover: string | null
   age: number | null
   year: number | null
   language: Language | null
   series: string | null
   seriesNumber?: number | null
   authors: { name: string; role: AuthorRole }[]
   genres: string[]
}

export function findBook(id: string) {
   return db
      .select({ book: books, series })
      .from(books)
      .leftJoin(series, eq(series.id, books.seriesId))
      .where(eq(books.id, id))
      .get()
}

export function listBookAuthors(bookId: string) {
   return db
      .select({ id: authors.id, name: authors.name, photo: authors.photo, role: bookAuthors.role })
      .from(bookAuthors)
      .innerJoin(authors, eq(authors.id, bookAuthors.authorId))
      .where(eq(bookAuthors.bookId, bookId))
      .orderBy(bookAuthors.position)
      .all()
}

export function listBookGenres(bookId: string) {
   return db
      .select({ id: genres.id, name: genres.name })
      .from(bookGenres)
      .innerJoin(genres, eq(genres.id, bookGenres.genreId))
      .where(eq(bookGenres.bookId, bookId))
      .orderBy(genres.name)
      .all()
}

export function listBookFiles(bookId: string) {
   return db
      .select({ id: files.id, type: files.type, name: files.name, size: files.size, durationMs: files.durationMs })
      .from(files)
      .where(eq(files.bookId, bookId))
      .orderBy(files.position)
      .all()
}

export function listPublishedChapters(bookId: string) {
   return db
      .select({ id: chapters.id, fileId: chapters.fileId, startMs: chapters.startMs, title: chapters.title })
      .from(chapters)
      .innerJoin(files, eq(files.id, chapters.fileId))
      .where(sql`${files.bookId} = ${bookId} and not ${chapters.isDraft}`)
      .orderBy(files.position, chapters.startMs)
      .all()
}

export function findOwnProgress(userId: string, bookId: string) {
   return db
      .select({
         status: progress.status,
         textCfi: progress.textCfi,
         textSection: progress.textSection,
         textAt: progress.textAt,
         audioFileId: progress.audioFileId,
         audioMs: progress.audioMs,
         percent: progress.percent,
         updatedAt: progress.updatedAt,
      })
      .from(progress)
      .where(sql`${progress.userId} = ${userId} and ${progress.bookId} = ${bookId}`)
      .get()
}

export function countRatings(bookId: string): number {
   return db.select({ total: count() }).from(ratings).where(eq(ratings.bookId, bookId)).get()?.total ?? 0
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

function indexBook(tx: Transaction, bookId: string): void {
   const names = tx
      .select({ title: books.title, author: authors.name })
      .from(books)
      .leftJoin(bookAuthors, sql`${bookAuthors.bookId} = ${books.id} and ${bookAuthors.role} = 'author'`)
      .leftJoin(authors, eq(authors.id, bookAuthors.authorId))
      .where(eq(books.id, bookId))
      .all()
   const words = plain([names[0]?.title, ...names.map(({ author }) => author)].join(' '))
   tx.run(sql`delete from books_fts where book_id = ${bookId}`)
   tx.run(sql`insert into books_fts (book_id, words) values (${bookId}, ${words})`)
}

// The form names authors, genres and the series; a name nobody has yet becomes a new row.
function idByName(tx: Transaction, table: typeof authors | typeof genres | typeof series, name: string): string {
   const known = tx
      .select({ id: table.id, name: table.name })
      .from(table)
      .all()
      .find((row) => plain(row.name) === plain(name))
   if (known !== undefined) {
      return known.id
   }
   const id = newId()
   tx.insert(table).values({ id, name: name.trim() }).run()
   return id
}

export function saveBook(id: string, input: BookInput): void {
   db.transaction((tx) => {
      const { series: seriesName, authors: people, genres: genreNames, ...fields } = input
      const values = { ...fields, seriesId: seriesName === null ? null : idByName(tx, series, seriesName) }
      tx.insert(books)
         .values({ id, ...values })
         .onConflictDoUpdate({ target: books.id, set: values })
         .run()

      tx.delete(bookAuthors).where(eq(bookAuthors.bookId, id)).run()
      for (const [position, { name, role }] of people.entries()) {
         const authorId = idByName(tx, authors, name)
         tx.insert(bookAuthors).values({ bookId: id, authorId, role, position }).onConflictDoNothing().run()
      }
      tx.delete(bookGenres).where(eq(bookGenres.bookId, id)).run()
      for (const name of genreNames) {
         tx.insert(bookGenres)
            .values({ bookId: id, genreId: idByName(tx, genres, name) })
            .onConflictDoNothing()
            .run()
      }
      indexBook(tx, id)
   })
}

export function deleteBook(id: string): void {
   db.transaction((tx) => {
      tx.run(sql`delete from books_fts where book_id = ${id}`)
      tx.delete(books).where(eq(books.id, id)).run()
   })
}

export function findSeries(id: string) {
   return db.select().from(series).where(eq(series.id, id)).get()
}

export function findAuthor(id: string) {
   return db.select().from(authors).where(eq(authors.id, id)).get()
}

export function updateAuthor(id: string, values: { name: string; photo: string | null; bio: string }): void {
   db.transaction((tx) => {
      tx.update(authors).set(values).where(eq(authors.id, id)).run()
      for (const { bookId } of tx.select().from(bookAuthors).where(eq(bookAuthors.authorId, id)).all()) {
         indexBook(tx, bookId)
      }
   })
}

export function deleteAuthor(id: string): void {
   const touched = db.select().from(bookAuthors).where(eq(bookAuthors.authorId, id)).all()
   db.transaction((tx) => {
      tx.delete(authors).where(eq(authors.id, id)).run()
      touched.forEach(({ bookId }) => {
         indexBook(tx, bookId)
      })
   })
}

export function listAuthors() {
   return db
      .select({
         id: authors.id,
         name: authors.name,
         photo: authors.photo,
         books: count(bookAuthors.bookId),
         written: sql<number>`count(*) filter (where ${bookAuthors.role} = 'author')`,
      })
      .from(authors)
      .leftJoin(bookAuthors, eq(bookAuthors.authorId, authors.id))
      .groupBy(authors.id)
      .orderBy(asc(authors.name))
      .all()
}

export function listGenres() {
   return db
      .select({ id: genres.id, name: genres.name, books: count(bookGenres.bookId) })
      .from(genres)
      .leftJoin(bookGenres, eq(bookGenres.genreId, genres.id))
      .groupBy(genres.id)
      .orderBy(asc(genres.name))
      .all()
}

export function listSeries() {
   return db
      .select({ id: series.id, name: series.name, books: count(books.id) })
      .from(series)
      .leftJoin(books, eq(books.seriesId, series.id))
      .groupBy(series.id)
      .orderBy(asc(series.name))
      .all()
}

const named = { genres, series }

export function renameNamed(kind: keyof typeof named, id: string, name: string): void {
   db.update(named[kind]).set({ name }).where(eq(named[kind].id, id)).run()
}

export function deleteNamed(kind: keyof typeof named, id: string): void {
   db.delete(named[kind]).where(eq(named[kind].id, id)).run()
}
