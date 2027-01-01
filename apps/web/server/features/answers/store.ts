import type { RecapLength } from '../../../shared/answers'
import type { TextPlace } from '../../../shared/links'
import type { Locale } from '../../../shared/locales'
import { and, eq } from 'drizzle-orm'
import { db } from '../../core/db'
import { recaps } from '../../core/schema'

// What a retelling depends on. Everybody who comes to the same chapter gets the same one.
export interface RecapKey {
   fileId: string
   until: TextPlace
   length: RecapLength
   locale: Locale
}

const isOf = ({ fileId, until: { section, at }, length, locale }: RecapKey) =>
   and(
      eq(recaps.fileId, fileId),
      eq(recaps.section, section),
      eq(recaps.at, at),
      eq(recaps.length, length),
      eq(recaps.locale, locale),
   )

export const findRecap = (key: RecapKey): string | undefined =>
   db.select({ text: recaps.text }).from(recaps).where(isOf(key)).get()?.text

export function saveRecap({ fileId, until: { section, at }, length, locale }: RecapKey, text: string): void {
   db.insert(recaps)
      .values({ fileId, section, at, length, locale, text })
      .onConflictDoUpdate({
         target: [recaps.fileId, recaps.section, recaps.at, recaps.length, recaps.locale],
         set: { text, createdAt: new Date() },
      })
      .run()
}
