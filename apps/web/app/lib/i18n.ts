import type { Locale } from '#shared/locales'
import { createI18n } from 'vue-i18n'
import { LOCALES } from '#shared/locales'
import en from '~/locales/en.json'
import ru from '~/locales/ru.json'

type KeysOf<Part, Path extends string = ''> = {
   [Key in keyof Part & string]: Part[Key] extends string ? `${Path}${Key}` : KeysOf<Part[Key], `${Path}${Key}.`>
}[keyof Part & string]
export type MessageKey = KeysOf<typeof en>
type Values = Record<string, string | number>

export const localeNames: Record<Locale, string> = { ru: 'Русский', en: 'English' }

// pickLocale takes the first language the app speaks. The list is what the browser asks for: «en-GB», «ru».
export function pickLocale(wanted: readonly string[]): Locale {
   const bases = wanted.map((tag) => tag.toLowerCase().split('-')[0])
   return bases.map((base) => LOCALES.find((locale) => locale === base)).find((locale) => locale !== undefined) ?? 'en'
}

const russian = new Intl.PluralRules('ru')
const { global } = createI18n({
   legacy: false,
   locale: 'en',
   fallbackLocale: 'en',
   messages: { ru, en } satisfies Record<Locale, typeof en>,
   // The forms of a message stand in the order «1 книга | 2 книги | 5 книг».
   pluralRules: { ru: (n) => ({ one: 0, few: 1 })[russian.select(n) as string] ?? 2 },
})

// The language of the app now. Only useLocale changes it.
export const { locale } = global

// The words are needed outside of components too, so everybody takes t from here and not from useI18n. It is reactive where it
// is called: in a template, a computed or a function, but not in a constant.
export const t = (key: MessageKey, values: Values = {}): string => global.t(key, values)

export const plural = (key: MessageKey, n: number, values: Values): string => global.t(key, values, { plural: n })

// isMessage tells whether there are words for a code that came from outside.
export const isMessage = (key: string): key is MessageKey => global.te(key, 'en')
