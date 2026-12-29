import type { MessageKey } from './i18n'
import { locale, plural, t } from './i18n'

// clock writes a moment of a recording: 5:07 or 1:05:07.
export function clock(ms: number): string {
   const seconds = Math.max(0, Math.floor(ms / 1000))
   const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
   const [hours = 0, minutes = 0, rest = 0] = parts
   const tail = String(rest).padStart(2, '0')
   return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`
}

// parseClock reads what clock writes; anything else is undefined.
export function parseClock(text: string): number | undefined {
   if (!/^\d+(?::[0-5]?\d){1,2}$/.test(text.trim())) {
      return undefined
   }
   return (
      text
         .trim()
         .split(':')
         .reduce((total, part) => total * 60 + Number(part), 0) * 1000
   )
}

export const numberText = (n: number, options?: Intl.NumberFormatOptions): string => n.toLocaleString(locale.value, options)
export const decimal = (n: number): string => numberText(n, { maximumFractionDigits: 1 })
export const dateText = (date: Date | string, options: Intl.DateTimeFormatOptions): string =>
   new Date(date).toLocaleString(locale.value, options)

// percentRead is how much of a book is behind. The first pages of a thick one are less than half a percent, and a book that
// has been begun must not look untouched.
export const percentRead = (share: number): number => (share > 0 ? Math.max(1, Math.round(share * 100)) : 0)

// duration writes a length in words: 12 h 5 min.
export function duration(ms: number): string {
   const minutes = Math.round(ms / 60_000)
   const hours = Math.floor(minutes / 60)
   return [...(hours > 0 ? [t('format.hours', { n: hours })] : []), t('format.minutes', { n: minutes % 60 })].join(' ')
}

// A page is 1800 characters, about 285 Russian words, and people read e-books at 150 words a minute:
// the mean of 8000 readers of a Russian app (Braslavski et al., 2016). Tests of reading give more, but nobody reads a novel so.
const MINUTES_ON_PAGE = 1.9

// readingTime is rough on purpose: the speed of two people easily differs by half.
export function readingTime(pages: number): string {
   const minutes = pages * MINUTES_ON_PAGE
   const short = Math.max(5, Math.round(minutes / 5) * 5)
   const time = short < 60 ? t('format.minutes', { n: short }) : t('format.hours', { n: decimal(Math.round(minutes / 30) / 2) })
   return t('format.about', { time })
}

export function megabytes(bytes: number): string {
   const size = Math.max(1, Math.round(bytes / 1024 / 1024))
   return size < 1000 ? t('format.megabytes', { n: size }) : t('format.gigabytes', { n: decimal(size / 1024) })
}

// yearText writes a year; before our era it is negative: 442 BC.
export function yearText(year: number): string {
   return year < 0 ? t('format.beforeEra', { year: -year }) : String(year)
}

// count joins a number and the right form of its words: 1 book, 3 books.
export const count = (n: number, key: MessageKey): string => plural(key, n, { n: numberText(n) })

// speedText writes how fast a recording plays: 1.25×.
export function speedText(speed: number, minimumFractionDigits = 0): string {
   return `${numberText(speed, { minimumFractionDigits, maximumFractionDigits: 2 })}×`
}
