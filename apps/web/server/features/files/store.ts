import type { FileType } from '../../../shared/books'
import { and, eq } from 'drizzle-orm'
import { db } from '../../core/db'
import { books, files } from '../../core/schema'

export function hasBook(id: string): boolean {
   return db.select({ id: books.id }).from(books).where(eq(books.id, id)).get() !== undefined
}

export function findFile(id: string) {
   return db.select().from(files).where(eq(files.id, id)).get()
}

export function listFiles(bookId: string, type?: FileType) {
   return db
      .select()
      .from(files)
      .where(and(eq(files.bookId, bookId), type && eq(files.type, type)))
      .orderBy(files.position)
      .all()
}

export function insertFile(file: typeof files.$inferInsert): void {
   db.insert(files).values(file).run()
}

export function deleteFileRow(id: string): void {
   db.delete(files).where(eq(files.id, id)).run()
}

export function setFileOrder(ids: string[]): void {
   db.transaction((tx) => {
      ids.forEach((id, position) => {
         tx.update(files).set({ position }).where(eq(files.id, id)).run()
      })
   })
}
