// A place in the text of a section is counted in characters of the whole body. The page on the screen and the document
// that is only read are made from one file, so the count is the same in both.
export interface Span {
   section: number
   from: number
   to: number
}

export interface ReadSection {
   section: number
   text: string
   // The same letter for letter, in small ones and without «ё».
   plain: string
   chapters: { title: string; at: number }[]
}

export interface Found extends Span {
   chapter: string
   before: string
   match: string
   after: string
}

export const MOST_FOUND = 200
const AROUND = 60

export const lettersIn = (text: string) => text.replaceAll(/\P{L}+/gu, '').length

// Some capitals become two letters when they are made small. Such a text stays as it is, or the places would move.
export function toPlain(text: string): string {
   const small = text.toLowerCase().replaceAll('ё', 'е')
   return small.length === text.length ? small : text
}

// findIn looks for the words in this order, whatever spaces and line ends are between them in the file.
export function findIn(sections: ReadSection[], query: string): Found[] {
   const words = toPlain(query).match(/\S+/g) ?? []
   if (words.join('').length < 2) {
      return []
   }
   const pattern = new RegExp(words.map((word) => word.replaceAll(/[$()*+./?[\\\]^{|}-]/g, '\\$&')).join('\\s+'), 'g')
   const found: Found[] = []
   for (const { section, text, plain, chapters } of sections) {
      for (const { 0: match, index: from } of plain.matchAll(pattern)) {
         const to = from + match.length
         found.push({
            section,
            from,
            to,
            chapter: chapters.findLast(({ at }) => at <= from)?.title ?? '',
            before: text
               .slice(Math.max(0, from - AROUND), from)
               .replace(/^\S*\s+/, '')
               .replaceAll(/\s+/g, ' '),
            match: text.slice(from, to).replaceAll(/\s+/g, ' '),
            after: text
               .slice(to, to + AROUND)
               .replace(/\s+\S*$/, '')
               .replaceAll(/\s+/g, ' '),
         })
         if (found.length === MOST_FOUND) {
            return found
         }
      }
   }
   return found
}
