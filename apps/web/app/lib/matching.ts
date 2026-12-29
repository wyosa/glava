import { plain } from '../../shared/books'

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
