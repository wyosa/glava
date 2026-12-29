import type { Locale } from '../../shared/locales'
import { db } from './db'
import { settings } from './schema'

export interface Settings {
   inviteOnly: boolean
   needsApproval: boolean
   // The language the model writes the cards of books in; null leaves it to the app of the person who asks.
   cardLocale: Locale | null
}

const ONLY_ROW = 1
// Closed until an admin says otherwise: whoever has an account sees every book.
const UNTOUCHED: Settings = { inviteOnly: true, needsApproval: false, cardLocale: null }

export const readSettings = (): Settings =>
   db
      .select({ inviteOnly: settings.inviteOnly, needsApproval: settings.needsApproval, cardLocale: settings.cardLocale })
      .from(settings)
      .get() ?? UNTOUCHED

export function changeSettings(change: Partial<Settings>): void {
   const next = { ...readSettings(), ...change }
   db.insert(settings)
      .values({ id: ONLY_ROW, ...next })
      .onConflictDoUpdate({ target: settings.id, set: next })
      .run()
}
