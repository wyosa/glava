import type { Status } from '../../../shared/books'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../core/db'
import { files, positionHistory, progress, ratings } from '../../core/schema'

type Changes = Partial<Omit<typeof progress.$inferInsert, 'userId' | 'bookId'>>

const ofPerson = (userId: string, bookId: string) => and(eq(progress.userId, userId), eq(progress.bookId, bookId))

export function findStatus(userId: string, bookId: string): Status | null {
   return db.select({ status: progress.status }).from(progress).where(ofPerson(userId, bookId)).get()?.status ?? null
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

export function listAudio(bookId: string) {
   return db
      .select({ id: files.id, durationMs: files.durationMs })
      .from(files)
      .where(and(eq(files.bookId, bookId), eq(files.type, 'audio')))
      .orderBy(files.position)
      .all()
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
