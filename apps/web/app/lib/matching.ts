import { plain, wordsOf } from '../../shared/books'

// matching keeps the rows whose name holds every word of the query, in any order. The closest come first:
// for «роман» it is «Роман», and only then «Исторический роман».
export function matching<Row extends { name: string }>(rows: Row[], query: string): Row[] {
   const whole = plain(query)
   const words = whole.split(/\s+/)
   const closeness = (name: string) => Number(name.startsWith(whole)) + Number(name === whole)
   return rows
      .map((row) => ({ row, name: plain(row.name) }))
      .filter(({ name }) => words.every((word) => name.includes(word)))
      .sort((a, b) => closeness(b.name) - closeness(a.name))
      .map(({ row }) => row)
}

// The index of the server knows «García» as «garcia».
const bareWords = (text: string): string[] => wordsOf(text.normalize('NFD').replaceAll(/\p{M}/gu, ''))

// startingWith keeps the rows where every word of the query begins a word of the name. This is how the server finds books,
// so an author stands under their own books and not under those of others.
export function startingWith<Row extends { name: string }>(rows: Row[], query: string): Row[] {
   const words = bareWords(query)
   return rows.filter(({ name }) => {
      const names = bareWords(name)
      return words.length > 0 && words.every((word) => names.some((one) => one.startsWith(word)))
   })
}
