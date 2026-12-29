import type { Link } from '../../../shared/links'
import type { Placed } from './link'
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { db } from '../../core/db'
import { newId } from '../../core/id'
import { authors, bookAuthors, books, chapters, files, jobs, phrasePlaces, phrases } from '../../core/schema'

export interface Chapter {
   fileId: string
   startMs: number
   title: string
}

const filesOf = (bookId: string) => db.select({ id: files.id }).from(files).where(eq(files.bookId, bookId))
const ofBook = (bookId: string, isDraft: boolean) => and(inArray(chapters.fileId, filesOf(bookId)), eq(chapters.isDraft, isDraft))

export function listChapters(bookId: string, isDraft: boolean): Chapter[] {
   return db
      .select({ fileId: chapters.fileId, startMs: chapters.startMs, title: chapters.title })
      .from(chapters)
      .innerJoin(files, eq(files.id, chapters.fileId))
      .where(ofBook(bookId, isDraft))
      .orderBy(files.position, chapters.startMs)
      .all()
}

export function insertChapter(chapter: Chapter, isDraft: boolean): void {
   db.insert(chapters)
      .values({ id: newId(), isDraft, ...chapter })
      .run()
}

export function deleteDrafts(bookId: string): void {
   db.delete(chapters).where(ofBook(bookId, true)).run()
}

// Publishing takes the place of everything there was; a draft leaves what readers see alone.
export function replaceChapters(bookId: string, list: Chapter[], publish: boolean): void {
   db.transaction((tx) => {
      tx.delete(chapters).where(ofBook(bookId, true)).run()
      if (publish) {
         tx.delete(chapters).where(ofBook(bookId, false)).run()
      }
      for (const chapter of list) {
         tx.insert(chapters)
            .values({ id: newId(), isDraft: !publish, ...chapter })
            .run()
      }
   })
}

export type Job = typeof jobs.$inferSelect

export function findLastJob(bookId: string): Job | undefined {
   return db.select().from(jobs).where(eq(jobs.bookId, bookId)).orderBy(desc(jobs.createdAt)).limit(1).get()
}

export function insertJob(bookId: string): void {
   db.insert(jobs).values({ id: newId(), type: 'chapters', bookId }).run()
}

export function updateJob(id: string, changes: Partial<Job>): void {
   db.update(jobs).set(changes).where(eq(jobs.id, id)).run()
}

const isRunning = (id: string) => and(eq(jobs.id, id), eq(jobs.status, 'running'))

// The worker tells how far it is only while the job is its own: somebody may stop it at any moment, and the last word of the
// worker must not start it again.
export function reportJob(id: string, changes: Partial<Job>): void {
   db.update(jobs).set(changes).where(isRunning(id)).run()
}

export const isJobRunning = (id: string): boolean =>
   db.select({ id: jobs.id }).from(jobs).where(isRunning(id)).get() !== undefined

export function stopJobs(bookId: string): void {
   db.update(jobs)
      .set({ status: 'stopped', error: null })
      .where(and(eq(jobs.bookId, bookId), inArray(jobs.status, ['queued', 'running'])))
      .run()
}

// The jobs that wait or run, whatever book they are about.
export function listActiveJobs() {
   return db
      .select({ bookId: jobs.bookId, status: jobs.status, step: jobs.step, progress: jobs.progress })
      .from(jobs)
      .where(inArray(jobs.status, ['queued', 'running']))
      .orderBy(asc(jobs.createdAt))
      .all()
}

export function takeJob(): Job | undefined {
   const next = db.select({ id: jobs.id }).from(jobs).where(eq(jobs.status, 'queued')).orderBy(asc(jobs.createdAt)).limit(1)
   return db.update(jobs).set({ status: 'running' }).where(inArray(jobs.id, next)).returning().get()
}

// There is one worker: a job that runs while it starts was cut off by the stop.
export function requeueInterrupted(): void {
   db.update(jobs).set({ status: 'queued' }).where(eq(jobs.status, 'running')).run()
}

export function findBookLanguage(bookId: string) {
   return db.select({ language: books.language }).from(books).where(eq(books.id, bookId)).get()?.language ?? null
}

// describeBook names the book the way a reader would: «Триумфальная арка, Эрих Мария Ремарк».
export function describeBook(bookId: string): string {
   const book = db.select({ title: books.title }).from(books).where(eq(books.id, bookId)).get()
   const names = db
      .select({ name: authors.name })
      .from(bookAuthors)
      .innerJoin(authors, eq(authors.id, bookAuthors.authorId))
      .where(and(eq(bookAuthors.bookId, bookId), eq(bookAuthors.role, 'author')))
      .orderBy(bookAuthors.position)
      .all()
   return [book?.title ?? '', ...names.map(({ name }) => name)].join(', ')
}

export function lastPhrase(fileId: string) {
   return db
      .select({ n: phrases.n, endMs: phrases.endMs })
      .from(phrases)
      .where(eq(phrases.fileId, fileId))
      .orderBy(desc(phrases.n))
      .limit(1)
      .get()
}

export function insertPhrase(phrase: typeof phrases.$inferInsert): void {
   db.insert(phrases).values(phrase).run()
}

export function listPhrases(bookId: string) {
   return db
      .select({ fileId: phrases.fileId, n: phrases.n, startMs: phrases.startMs, endMs: phrases.endMs, text: phrases.text })
      .from(phrases)
      .innerJoin(files, sql`${files.id} = ${phrases.fileId} and ${files.bookId} = ${bookId}`)
      .orderBy(files.position, phrases.n)
      .all()
}

const epub = alias(files, 'epub')
const isLinked = sql`exists (
   select 1 from ${phrasePlaces} where ${phrasePlaces.textId} = ${epub.id} and ${phrasePlaces.fileId} = ${files.id})`

// findUnlinked finds a text of a book with a transcript whose phrases have not been looked for in it. Until a job has heard
// the whole recording, the transcript is not complete.
export function findUnlinked(): { bookId: string; textId: string } | undefined {
   return db
      .select({ bookId: files.bookId, textId: epub.id })
      .from(files)
      .innerJoin(epub, and(eq(epub.bookId, files.bookId), eq(epub.type, 'epub')))
      .where(
         sql`${files.type} = 'audio' and not ${isLinked}
            and exists (select 1 from ${phrases} where ${phrases.fileId} = ${files.id})
            and not exists (select 1 from ${jobs} where ${jobs.bookId} = ${files.bookId} and ${jobs.status} <> 'done'
               and ${jobs.step} = 'transcribe')`,
      )
      .limit(1)
      .get()
}

export function saveLinks(textId: string, places: { fileId: string; n: number; place?: Placed }[]): void {
   db.transaction((tx) => {
      tx.delete(phrasePlaces).where(eq(phrasePlaces.textId, textId)).run()
      for (const { fileId, n, place } of places) {
         tx.insert(phrasePlaces)
            .values({ textId, fileId, n, ...place })
            .run()
      }
   })
}

// findLinkMark names the recordings that are linked to a text. It is empty when there are none.
export function findLinkMark(textId: string): string {
   return db
      .select({ id: files.id })
      .from(files)
      .innerJoin(epub, and(eq(epub.id, textId), eq(epub.bookId, files.bookId)))
      .where(isLinked)
      .orderBy(files.position)
      .all()
      .map(({ id }) => id)
      .join()
}

export function listLinks(textId: string): Link[] {
   return db
      .select({
         fileId: phrases.fileId,
         ms: phrases.startMs,
         section: sql<number>`${phrasePlaces.section}`,
         at: sql<number>`${phrasePlaces.at}`,
         percent: sql<number>`${phrasePlaces.percent}`,
      })
      .from(phrasePlaces)
      .innerJoin(phrases, and(eq(phrases.fileId, phrasePlaces.fileId), eq(phrases.n, phrasePlaces.n)))
      .innerJoin(files, eq(files.id, phrases.fileId))
      .where(and(eq(phrasePlaces.textId, textId), isNotNull(phrasePlaces.section)))
      .orderBy(files.position, phrases.n)
      .all()
}
