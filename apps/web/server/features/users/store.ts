import type { Role } from '../../../shared/roles'
import { and, desc, eq, gt, isNull, or } from 'drizzle-orm'
import { toHandle } from '../../../shared/handles'
import { isOpenInvite } from '../../core/auth'
import { db } from '../../core/db'
import { invites, users } from '../../core/schema'

export function listOpenInvites() {
   return db
      .select({ code: invites.code, role: invites.role, expiresAt: invites.expiresAt })
      .from(invites)
      .where(and(isNull(invites.usedAt), gt(invites.expiresAt, new Date())))
      .orderBy(desc(invites.createdAt))
      .all()
}

export function hasOpenInvite(code: string): boolean {
   return db.select({ code: invites.code }).from(invites).where(isOpenInvite(code)).get() !== undefined
}

export function insertInvite(invite: { code: string; role: Role; createdBy: string | null; expiresAt: Date }): void {
   db.insert(invites).values(invite).run()
}

export function deleteInvite(code: string): void {
   db.delete(invites).where(eq(invites.code, code)).run()
}

// The invites nobody has made are those the server printed itself.
export function deleteServerInvites(): void {
   db.delete(invites)
      .where(and(isNull(invites.createdBy), isNull(invites.usedAt)))
      .run()
}

export function hasActiveAdmin(): boolean {
   const admin = db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.banned, false), eq(users.approved, true)))
      .get()
   return admin !== undefined
}

// address is an id or a handle. The id wins, so no handle can stand in the place of another person.
export function findPerson(address: string) {
   return db
      .select({ id: users.id, name: users.name, image: users.image, banner: users.banner, handle: users.handle })
      .from(users)
      .where(
         and(or(eq(users.id, address), eq(users.handle, toHandle(address))), eq(users.banned, false), eq(users.approved, true)),
      )
      .orderBy(desc(eq(users.id, address)))
      .get()
}

export function approvePerson(id: string) {
   return db.update(users).set({ approved: true }).where(eq(users.id, id)).returning({ id: users.id }).get()
}

// The rows of the person in the other tables go by themselves. An open invite would stay without its author and pass for one of
// the server, and a removed admin could come back by their own link.
export function deletePerson(id: string) {
   return db.transaction((tx) => {
      tx.delete(invites)
         .where(and(eq(invites.createdBy, id), isNull(invites.usedAt)))
         .run()
      return tx.delete(users).where(eq(users.id, id)).returning({ id: users.id }).get()
   })
}

export function findPictureEdits(id: string) {
   return db.select({ image: users.imageEdit, banner: users.bannerEdit }).from(users).where(eq(users.id, id)).get()
}

// The handle of a banned person stays theirs.
export function findHandleOwner(handle: string): string | undefined {
   return db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).get()?.id
}

export function updatePerson(id: string, change: Partial<typeof users.$inferInsert>): void {
   db.update(users).set(change).where(eq(users.id, id)).run()
}
