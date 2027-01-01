import type { Status } from '../../../shared/books'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import { db } from '../../core/db'
import { files, positionHistory, progress, ratings, textPlaces } from '../../core/schema'

type Changes = Partial<Omit<typeof progress.$inferInsert, 'userId' | 'bookId'>>

const ofPerson = (userId: string, bookId: string) => and(eq(progress.userId, userId), eq(progress.bookId, bookId))

export function findStatus(userId: string, bookId: string): Status | null {
   return db.select({ status: progress.status }).from(progress).where(ofPerson(userId, bookId)).get()?.status ?? null
}

export function findProgress(userId: string, bookId: string) {
   return db.select().from(progress).where(ofPerson(userId, bookId)).get()
}

export function findPlace(userId: string, bookId: string) {
   return db
      .select({ fileId: progress.audioFileId, ms: progress.audioMs, updatedAt: progress.updatedAt })
      .from(progress)
      .where(ofPerson(userId, bookId))
      .get()
}

export function saveProgress(userId: string, bookId: string, changes: Changes): void {
   const values = { updatedAt: new Date(), ...changes }
   db.insert(progress)
      .values({ userId, bookId, ...values })
      .onConflictDoUpdate({ target: [progress.userId, progress.bookId], set: values })
      .run()
}

// saveTexts leaves the time of the progress alone: a page that comes late is measured by it. Of a book nobody has read
// before, that is the beginning of time.
export function saveTexts(userId: string, bookId: string, texts: Pick<Changes, 'chosenTextId' | 'lastTextId' | 'percent'>): void {
   db.insert(progress)
      .values({ userId, bookId, updatedAt: new Date(0), ...texts })
      .onConflictDoUpdate({ target: [progress.userId, progress.bookId], set: texts })
      .run()
}

// listPages answers with the last page of the person in every text of the book.
export function listPages(userId: string, bookId: string) {
   return db
      .select({
         fileId: textPlaces.fileId,
         cfi: textPlaces.cfi,
         percent: textPlaces.percent,
         updatedAt: textPlaces.updatedAt,
      })
      .from(textPlaces)
      .innerJoin(files, eq(files.id, textPlaces.fileId))
      .where(and(eq(textPlaces.userId, userId), eq(files.bookId, bookId)))
      .all()
}

// findTurnedBook names the book whose page the person has turned last, if that was after the moment.
export function findTurnedBook(userId: string, after: Date): string | undefined {
   return db
      .select({ bookId: files.bookId })
      .from(textPlaces)
      .innerJoin(files, eq(files.id, textPlaces.fileId))
      .where(and(eq(textPlaces.userId, userId), gt(textPlaces.updatedAt, after)))
      .orderBy(desc(textPlaces.updatedAt))
      .limit(1)
      .get()?.bookId
}

export function savePage(page: typeof textPlaces.$inferInsert): void {
   db.insert(textPlaces)
      .values(page)
      .onConflictDoUpdate({ target: [textPlaces.userId, textPlaces.fileId], set: page })
      .run()
}

export function saveRating(userId: string, bookId: string, value: number | null): void {
   if (value === null) {
      db.delete(ratings)
         .where(and(eq(ratings.userId, userId), eq(ratings.bookId, bookId)))
         .run()
      return
   }
   db.insert(ratings)
      .values({ userId, bookId, value })
      .onConflictDoUpdate({ target: [ratings.userId, ratings.bookId], set: { value } })
      .run()
}

const KEPT_POSITIONS = 30

export function keepPosition(userId: string, bookId: string, position: { fileId: string; ms: number }): void {
   db.insert(positionHistory)
      .values({ userId, ...position })
      .run()
   db.run(sql`
      delete from position_history where id in (
         select h.id from position_history h join files f on f.id = h.file_id
         where h.user_id = ${userId} and f.book_id = ${bookId} order by h.id desc limit -1 offset ${KEPT_POSITIONS})`)
}

export function listPositions(userId: string, bookId: string) {
   return db
      .select({
         id: positionHistory.id,
         fileId: positionHistory.fileId,
         ms: positionHistory.ms,
         createdAt: positionHistory.createdAt,
      })
      .from(positionHistory)
      .innerJoin(files, eq(files.id, positionHistory.fileId))
      .where(and(eq(positionHistory.userId, userId), eq(files.bookId, bookId)))
      .orderBy(desc(positionHistory.id))
      .all()
}
