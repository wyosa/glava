import type { AuthorRole } from '../../../shared/books'
import type { Language } from '../../../shared/languages'
import { asc, count, eq, sql } from 'drizzle-orm'
import { plain } from '../../../shared/books'
import { db } from '../../core/db'
import { newId } from '../../core/id'
import { authors, bookAuthors, bookGenres, books, chapters, files, genres, ratings, series } from '../../core/schema'

interface BookInput {
   title: string
   description: string
   cover: string | null
   age: number | null
   year: number | null
   century?: number | null | undefined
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
      .select({
         id: files.id,
         type: files.type,
         name: files.name,
         title: files.title,
         size: files.size,
         pages: files.pages,
         durationMs: files.durationMs,
      })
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

export function countRatings(bookId: string): number {
   return db.select({ total: count() }).from(ratings).where(eq(ratings.bookId, bookId)).get()?.total ?? 0
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

// A transaction that reads before it writes takes its turn at the start: once it has read, SQLite refuses it the turn at
// once if the worker is writing, however long it is ready to wait.
const AT_ONCE = { behavior: 'immediate' } as const

function indexBook(tx: Transaction, bookId: string): void {
   const names = tx
      .select({ title: books.title, series: series.name, author: authors.name })
      .from(books)
      .leftJoin(series, eq(series.id, books.seriesId))
      .leftJoin(bookAuthors, sql`${bookAuthors.bookId} = ${books.id} and ${bookAuthors.role} = 'author'`)
      .leftJoin(authors, eq(authors.id, bookAuthors.authorId))
      .where(eq(books.id, bookId))
      .all()
   const words = plain([names[0]?.title, ...names.map(({ author }) => author), names[0]?.series].join(' '))
   tx.run(sql`delete from books_fts where book_id = ${bookId}`)
   tx.run(sql`insert into books_fts (book_id, words) values (${bookId}, ${words})`)
}

type NameTable = typeof authors | typeof genres | typeof series

function findByName(tx: Transaction, table: NameTable, name: string) {
   return tx
      .select({ id: table.id, name: table.name })
      .from(table)
      .all()
      .find((row) => plain(row.name) === plain(name))
}

function insertName(tx: Transaction, table: NameTable, name: string): string {
   const id = newId()
   tx.insert(table).values({ id, name: name.trim() }).run()
   return id
}

// The form names authors, genres and the series; a name nobody has yet becomes a new row.
const idByName = (tx: Transaction, table: NameTable, name: string): string =>
   findByName(tx, table, name)?.id ?? insertName(tx, table, name)

export function saveBook(id: string, input: BookInput): void {
   db.transaction((tx) => {
      const { series: seriesName, authors: people, genres: genreNames, ...fields } = input
      const values = {
         ...fields,
         century: fields.year === null ? fields.century : null,
         seriesId: seriesName === null ? null : idByName(tx, series, seriesName),
      }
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
   }, AT_ONCE)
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

// addNamed gives the id of the new row, or the name that is there already.
export function addNamed(kind: keyof typeof named, name: string): { id: string } | { taken: string } {
   return db.transaction((tx) => {
      const known = findByName(tx, named[kind], name)
      return known === undefined ? { id: insertName(tx, named[kind], name) } : { taken: known.name }
   }, AT_ONCE)
}

// The search knows a book by its series too, and not by its genres.
function changeNamed(kind: keyof typeof named, id: string, change: (tx: Transaction) => void): void {
   db.transaction((tx) => {
      const touched = kind === 'series' ? tx.select({ id: books.id }).from(books).where(eq(books.seriesId, id)).all() : []
      change(tx)
      touched.forEach((book) => {
         indexBook(tx, book.id)
      })
   }, AT_ONCE)
}

export function renameNamed(kind: keyof typeof named, id: string, name: string): void {
   changeNamed(kind, id, (tx) => {
      tx.update(named[kind]).set({ name }).where(eq(named[kind].id, id)).run()
   })
}

export function deleteNamed(kind: keyof typeof named, id: string): void {
   changeNamed(kind, id, (tx) => {
      tx.delete(named[kind]).where(eq(named[kind].id, id)).run()
   })
}
