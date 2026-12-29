import type { FileType } from '../../../shared/books'
import { and, eq } from 'drizzle-orm'
import { db } from '../../core/db'
import { authors, books, files, users } from '../../core/schema'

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

export function listCovers(): string[] {
   return db
      .select({ address: books.cover })
      .from(books)
      .all()
      .flatMap(({ address }) => address ?? [])
}

// listPictures names the address of every picture that somebody sees or may still cut anew.
export function listPictures(): string[] {
   const { image, banner, imageEdit, bannerEdit } = users
   const people = db.select({ image, banner, imageEdit, bannerEdit }).from(users).all()
   const photos = db.select({ address: authors.photo }).from(authors).all()
   return [
      ...listCovers(),
      ...[
         ...photos.map(({ address }) => address),
         ...people.flatMap((person) => [person.image, person.banner, person.imageEdit?.source, person.bannerEdit?.source]),
      ].flatMap((address) => address ?? []),
   ]
}

export function insertFile(file: typeof files.$inferInsert): void {
   db.insert(files).values(file).run()
}

// firstText is the text an older version of the app means: it knows of one in a book and does not name it.
export function firstText(bookId: string): string | undefined {
   return listFiles(bookId, 'epub')[0]?.id
}

export function setFileTitle(id: string, title: string | null): void {
   db.update(files).set({ title }).where(eq(files.id, id)).run()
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
