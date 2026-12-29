export const LANGUAGES = {
   ru: 'Русский',
   en: 'Английский',
   uk: 'Украинский',
   de: 'Немецкий',
   fr: 'Французский',
   es: 'Испанский',
   it: 'Итальянский',
   pl: 'Польский',
} as const

export type Language = keyof typeof LANGUAGES
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[]
