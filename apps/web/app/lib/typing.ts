import { plain } from '../../shared/books'

interface Named {
   id: string
   title: string
   authors: string
}

const wordsOf = (text: string): string[] => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

// typeKey tells what a key makes of the words typed over the grid; undefined is a key that means nothing there.
// Once the words have left the screen nobody remembers them, so the next letter starts anew. Only a letter or a digit
// starts: a space scrolls the page, and Firefox opens its own search with «/».
export function typeKey(typed: string, key: string, isShown: boolean): string | undefined {
   if (typed !== '' && key === 'Escape') {
      return ''
   }
   if (typed !== '' && key === 'Backspace') {
      return [...typed].slice(0, -1).join('')
   }
   if (typed !== '' && isShown && [...key].length === 1) {
      return typed + key
   }
   return /^[\p{L}\p{N}]$/u.test(key) ? key : undefined
}

// fitting names the books where every typed word starts a word of the title or of an author, as the search of the server does.
export function fitting(books: Named[], typed: string): Set<string> {
   const starts = wordsOf(typed)
   const fits = ({ title, authors }: Named) => {
      const words = wordsOf(`${title} ${authors}`)
      return starts.every((start) => words.some((word) => word.startsWith(start)))
   }
   return new Set(books.filter(fits).map(({ id }) => id))
}
