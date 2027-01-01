import type { LetterSpan, TextPlace } from '../../../shared/links'
import { rootOf } from '../chapters/match'

// What the model is shown of a book. Everything here ends where the person is: what it has not seen it cannot give away.

// A model takes a million tokens. Of a longer book the last part is kept, which the question is rather about.
const MOST = 2_500_000
// How much around a fragment tells what it means, in characters.
const BEFORE = 1500
const AFTER = 700
// The places that have told of a name before: who it is is said at the first ones, and what has become of them at the last.
const FIRST = 4
const LAST = 3
const LEAD = 200
const FOLLOW = 300
// More words than this are a phrase, and its words alone mean nothing.
const LONGEST_NAME = 4

// offsetOf finds the character after the letters a share takes. The reader counts letters in the same way.
function offsetOf(text: string, at: number): number {
   const runs = [...text.matchAll(/\p{L}+/gu)]
   const total = runs.reduce((sum, [run]) => sum + run.length, 0)
   let rest = Math.round(at * total)
   // The signs after the last letter belong to it.
   if (rest >= total) {
      return text.length
   }
   for (const { 0: run, index } of runs) {
      if (rest <= run.length) {
         return rest === 0 ? 0 : index + rest
      }
      rest -= run.length
   }
   return 0
}

export function textBefore(texts: string[], { section, at }: TextPlace): string {
   const text = texts[section] ?? ''
   return [...texts.slice(0, section), text.slice(0, offsetOf(text, at))]
      .filter((part) => part.trim() !== '')
      .join('\n\n')
      .slice(-MOST)
}

// A short word stands in a place more than once, so the one that is meant is marked.
export const MARKS = ['>>>', '<<<'] as const

// around is the fragment in its place, with what stands next to it as far as the person has read.
export function around(texts: string[], { section, from, to }: LetterSpan, seen: TextPlace): string {
   const text = texts[section] ?? ''
   const last = offsetOf(text, from)
   const gap = text.slice(last).search(/\p{L}/u)
   const first = gap === -1 ? text.length : last + gap
   // A year has no letters to count: it is what stands between two of them.
   const [start, end] = to > from ? [first, offsetOf(text, to)] : [last, first]
   const read = seen.section === section ? offsetOf(text, seen.at) : text.length
   const [before, after] = [text.slice(Math.max(0, start - BEFORE), start), text.slice(end, Math.min(read, end + AFTER))]
   return `${before}${MARKS[0]}${text.slice(start, end).trim()}${MARKS[1]}${after}`.trim()
}

const isName = (word: string) => /^\p{Lu}/u.test(word)

// mentions finds where the book has spoken of the same before the fragment, by the roots of the words: «Равича» is «Равич».
export function mentions(texts: string[], { section, from }: LetterSpan, quote: string): string[] {
   const words = quote.match(/\p{L}+/gu) ?? []
   const roots = words.filter((word) => word.length > 3 || (isName(word) && word.length > 1)).map(rootOf)
   if (roots.length === 0 || words.length > LONGEST_NAME) {
      return []
   }
   const before = textBefore(texts, { section, at: from })
   const pattern = new RegExp(`(?<!\\p{L})(?:${roots.join('|').replaceAll('е', '[её]')})`, 'giu')
   const places: number[] = []
   for (const { index } of before.matchAll(pattern)) {
      if (index > (places.at(-1) ?? -Infinity) + LEAD + FOLLOW) {
         places.push(index)
      }
   }
   const shown = places.length > FIRST + LAST ? [...places.slice(0, FIRST), ...places.slice(-LAST)] : places
   return shown.map((place) =>
      before
         .slice(Math.max(0, place - LEAD), place + FOLLOW)
         .replaceAll(/\s+/g, ' ')
         .trim(),
   )
}
