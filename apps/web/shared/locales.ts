// The languages the app speaks. The words are in app/locales.
export const LOCALES = ['ru', 'en'] as const
export type Locale = (typeof LOCALES)[number]
