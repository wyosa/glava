import { eq } from 'drizzle-orm'
import { db } from '../../core/db'
import { players } from '../../core/schema'

export function findPlayer(userId: string) {
   return db.select().from(players).where(eq(players.userId, userId)).get()
}

export function savePlayer(userId: string, changes: { bookId: string | null; speed?: number }): void {
   db.insert(players)
      .values({ userId, ...changes })
      .onConflictDoUpdate({ target: players.userId, set: changes })
      .run()
}
