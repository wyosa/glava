import type { TextPlace } from '../../../shared/links'
import type { Phrase } from './match'
import { align, BLOCK, cut, MOST_BLOCKS, rootOf, weigh, Words } from './match'

export interface Placed extends TextPlace {
   percent: number
}

// How far from the way of the blocks a word may have its pair, in blocks.
const REACH = 4
// The words around a phrase that tell its place, and how many of them must have a pair.
const AROUND = 40
const FEWEST = 5
const SHORTEST_ROOT = 4

interface Word {
   root: string
   section: number
   // How many letters stand before it: in its section and in the whole book.
   inSection: number
   inBook: number
}

function readWords(texts: string[]): { words: Word[]; lengths: number[]; total: number } {
   const words: Word[] = []
   let total = 0
   const lengths = texts.map((text, section) => {
      let inSection = 0
      for (const [word] of text.matchAll(/\p{L}+/gu)) {
         if (word.length >= SHORTEST_ROOT) {
            words.push({ root: rootOf(word), section, inSection, inBook: total + inSection })
         }
         inSection += word.length
      }
      total += inSection
      return inSection
   })
   return { words, lengths, total }
}

// wayThrough draws a line through the pairs of blocks and answers where a word of one text is in the other.
function wayThrough(pairs: [number, number][], size: number): (book: number) => number {
   let k = 0
   return (book) => {
      const block = book / size - 0.5
      while (k < pairs.length - 2 && (pairs[k + 1]?.[0] ?? 0) < block) {
         k += 1
      }
      const [[b1, s1], [b2, s2]] = [pairs[k] ?? [0, 0], pairs[k + 1] ?? pairs[k] ?? [0, 0]]
      const share = b2 === b1 ? 0 : Math.min(1, Math.max(0, (block - b1) / (b2 - b1)))
      return Math.round((s1 + share * (s2 - s1) + 0.5) * size)
   }
}

const [PAIR, UP, LEFT] = [1, 2, 3]

interface Strip {
   weight: (root: string) => number
   // How far from the middle a pair may be.
   reach: number
   // The part of the book to look at.
   from: number
   to: number
}

// pairWords finds the heaviest row of equal words that go in the same order in both texts, near the way of the blocks. It
// fills a strip of the usual table, a row for every word of the book.
function pairWords(
   book: string[],
   speech: string[],
   middleOf: (book: number) => number,
   { weight, reach, from, to }: Strip,
): [number, number][] {
   const width = 2 * reach + 1
   const starts = book.map((_, i) => middleOf(i) - reach)
   const steps = new Uint8Array(book.length * width)
   let above = new Float32Array(width)
   let best = { score: 0, i: -1, j: -1 }

   for (let i = Math.max(0, from); i < Math.min(book.length, to); i += 1) {
      const root = book[i] ?? ''
      const start = starts[i] ?? 0
      const shift = start - (starts[i - 1] ?? start)
      const value = weight(root) ** 2
      const row = new Float32Array(width)
      row.forEach((_, k) => {
         const pair = speech[start + k] === root ? (above[k + shift - 1] ?? 0) + value : 0
         const [up, left] = [above[k + shift] ?? 0, row[k - 1] ?? 0]
         const score = Math.max(pair, up, left)
         row[k] = score
         steps[i * width + k] = score === 0 ? 0 : [pair, up, left].indexOf(score) + PAIR
         if (score > best.score) {
            best = { score, i, j: start + k }
         }
      })
      above = row
   }

   const stepAt = (i: number, j: number) => {
      const k = j - (starts[i] ?? 0)
      return i >= 0 && k >= 0 && k < width ? (steps[i * width + k] ?? 0) : 0
   }
   return follow(best, stepAt)
}

// follow goes back along the steps from the last pair to the first.
function follow({ i, j }: { i: number; j: number }, stepAt: (i: number, j: number) => number): [number, number][] {
   const pairs: [number, number][] = []
   for (let step = stepAt(i, j); step !== 0; step = stepAt(i, j)) {
      if (step === PAIR) {
         pairs.push([i, j])
      }
      i -= step === LEFT ? 0 : 1
      j -= step === UP ? 0 : 1
   }
   return pairs.reverse()
}

// middle is the value half of the weight stands before.
function middle(values: { value: number; weight: number }[]): number {
   const sorted = values.sort((a, b) => a.value - b.value)
   let rest = sorted.reduce((sum, { weight }) => sum + weight, 0) / 2
   return (
      sorted.find(({ weight }) => {
         rest -= weight
         return rest <= 0
      })?.value ?? 0
   )
}

// toOwnSection moves a place over the edge of a section, when the words of the phrase are on the other side. The place comes
// from the words around too, and there it may miss by a sentence: a chapter would begin without its first one.
function toOwnSection(place: number, own: number[], words: Word[]): number {
   const home = words[own[Math.floor(own.length / 2)] ?? -1]?.section
   const section = words[place]?.section
   if (own.length < 2 || home === undefined || section === undefined || home === section) {
      return place
   }
   const step = home > section ? 1 : -1
   const steps = Array.from({ length: AROUND }, (_, i) => place + (i + 1) * step)
   return steps.find((i) => words[i]?.section === home) ?? place
}

// beginAfterPause gives a chapter its first sentence back. In another translation the words of a sentence may be all
// different, and it seems to be the last one of the chapter before; but the reader takes a breath before a chapter.
function beginAfterPause(places: (Placed | undefined)[], phrases: Phrase[]): (Placed | undefined)[] {
   const pause = (n: number) => {
      const [last, next] = [phrases[n - 1], phrases[n]]
      return last !== undefined && last.fileId === next?.fileId ? next.startMs - last.endMs : Infinity
   }
   return places.map((place, n) => {
      const next = places[n + 1]
      const isLast = place !== undefined && next !== undefined && next.section > place.section
      return isLast && pause(n) > pause(n + 1) ? { ...next, at: 0 } : place
   })
}

// A long book has twenty thousand phrases, and a phone loads the places of them all. This many digits still tell a letter.
const short = (share: number) => Number(share.toFixed(6))

// linkPhrases finds where in the text every phrase of the recording stands; the credits and what the file does not have get
// nothing. The two may be different translations: then few words agree, and the place comes from all of them around.
export function linkPhrases(texts: string[], phrases: Phrase[]): (Placed | undefined)[] {
   const { words, lengths, total } = readWords(texts)
   const book = words.map(({ root }) => root)
   const { roots: speech, starts } = new Words(phrases)
   const weight = weigh(book, speech)
   const size = Math.max(BLOCK, Math.ceil(Math.max(book.length, speech.length) / MOST_BLOCKS))
   const blocks = align(cut(book, size), cut(speech, size), weight)
   const [first, last] = [blocks[0], blocks.at(-1)]
   if (first === undefined || last === undefined || first === last) {
      return phrases.map(() => undefined)
   }

   // The recording may be a part of the book: outside of what the two share, equal words mean nothing.
   const pairs = pairWords(book, speech, wayThrough(blocks, size), {
      weight,
      reach: REACH * size,
      from: (first[0] - 1) * size,
      to: (last[0] + 2) * size,
   })
   const placeOf = (word: Word | undefined) =>
      word && {
         section: word.section,
         at: short(word.inSection / (lengths[word.section] ?? 1)),
         percent: short(word.inBook / total),
      }
   // One text may be a little longer than the other everywhere.
   const slope = (last[0] - first[0]) / Math.max(1, last[1] - first[1])
   let [from, to, reached] = [0, 0, 0]
   const places = starts.map((start, n) => {
      while (from < pairs.length && (pairs[from]?.[1] ?? 0) < start - AROUND) {
         from += 1
      }
      while (to < pairs.length && (pairs[to]?.[1] ?? 0) <= start + AROUND) {
         to += 1
      }
      const near = pairs.slice(from, to)
      if (near.length < FEWEST) {
         return undefined
      }
      const shift = middle(
         near.map(([i, j]) => ({
            value: i - j * slope,
            weight: weight(book[i] ?? '') / (1 + Math.abs(j - start) / 10),
         })),
      )
      const end = starts[n + 1] ?? speech.length
      const own = near.filter(([, j]) => j >= start && j < end).map(([i]) => i)
      reached = Math.min(words.length - 1, Math.max(reached, toOwnSection(Math.round(start * slope + shift), own, words)))
      return placeOf(words[reached])
   })
   return beginAfterPause(places, phrases)
}
