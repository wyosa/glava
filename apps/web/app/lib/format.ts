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

// duration writes a length in words: 12 ч 5 мин.
export function duration(ms: number): string {
   const minutes = Math.round(ms / 60_000)
   const hours = Math.floor(minutes / 60)
   return [hours > 0 ? `${hours} ч` : '', `${minutes % 60} мин`].join(' ').trim()
}

// A page is 1800 characters, about 285 Russian words, and people read e-books at 150 words a minute:
// the mean of 8000 readers of a Russian app (Braslavski et al., 2016). Tests of reading give more, but nobody reads a novel so.
const MINUTES_ON_PAGE = 1.9

// readingTime is rough on purpose: the speed of two people easily differs by half.
export function readingTime(pages: number): string {
   const minutes = pages * MINUTES_ON_PAGE
   const short = Math.max(5, Math.round(minutes / 5) * 5)
   return short < 60 ? `около ${short} мин` : `около ${decimal(Math.round(minutes / 30) / 2)} ч`
}

export function megabytes(bytes: number): string {
   const size = Math.max(1, Math.round(bytes / 1024 / 1024))
   return size < 1000 ? `${size} МБ` : `${decimal(size / 1024)} ГБ`
}

const rules = new Intl.PluralRules('ru')

// count joins a number and its word: count(3, 'книга', 'книги', 'книг') is «3 книги».
export function count(n: number, one: string, few: string, many: string): string {
   const form = rules.select(n)
   const words: Partial<Record<Intl.LDMLPluralRule, string>> = { one, few }
   return `${n.toLocaleString('ru')} ${words[form] ?? many}`
}

// speedText writes how fast a recording plays: 1,25×.
export function speedText(speed: number, minimumFractionDigits = 0): string {
   return `${speed.toLocaleString('ru', { minimumFractionDigits, maximumFractionDigits: 2 })}×`
}

export function decimal(n: number): string {
   return n.toLocaleString('ru', { maximumFractionDigits: 1 })
}
