// The languages a book may be in. The names of them are in app/locales.
export const LANGUAGE_CODES = ['ru', 'en', 'uk', 'de', 'fr', 'es', 'it', 'pl'] as const
export type Language = (typeof LANGUAGE_CODES)[number]
