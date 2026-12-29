import type { Section } from '../../core/epub'
import { plain } from '../../../shared/books'

export interface Phrase {
   fileId: string
   startMs: number
   endMs: number
   text: string
}

export interface Match {
   title: string
   // The phrase the chapter begins with, by its number in the transcript.
   phrase: number
   // False when the texts are not alike enough to be certain, and it is better to have a look at the meaning.
   isSure: boolean
   // How the text ends before the chapter and how it begins in it.
   before: string
   after: string
}

const LONGEST_PAUSE = 3000
// Words in a block. The blocks are compared first, all with all, and then the words around each border.
export const BLOCK = 50
export const MOST_BLOCKS = 2500
// How alike two blocks are by chance, and what it costs to leave one without a pair.
const CHANCE = 0.1
const SKIP = 0.02
// How far from the place the blocks point to the chapter may begin, in blocks.
const REACH = 4
// The nearest words show the exact phrase, the far ones that the place is right. Speech has more words that are misheard.
const SPANS = [10, 30, 90]
const EXTRA = 1.2
const PAUSE_WEIGHT = 0.02 / 1000
// Below this the chapter is not in the recording; the next two make a match certain.
const NOTHING_ALIKE = 0.05
const ALIKE = 0.15
const AHEAD = 0.02
const SHORTEST_TEXT = 8
const CONTEXT = 300
// An edition that has fewer of the chapters than this is no guide to the recording, however close its words are.
const MOST_CHAPTERS = 0.8
// Where two texts meet in the recording is known this well, in phrases.
const NEAR = 40

// «Глава вторая» and «Часть 2» are announcements, «Глава семьи встал» and «Вторник» are not.
const PART = /^(?:глава|часть|книга|том|раздел|part|book)$/
const PART_ALWAYS = /^(?:chapter|розділ)$/
const ALONE =
   /^(?:пролог|эпилог|предисловие|послесловие|введение|вступление|заключение|епілог|передмова|prologue|epilogue|preface|introduction)$/
const NUMBER =
   /^(?:\d+|[ivxlc]+|(?:перв|втор|четверт|пят|шест|седьм|восьм|девят|десят|сороков|\p{L}{2,8}дцат)(?:ая|ое|ый|ой)|трет(?:ья|ье|ий)|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять|сорок|\p{L}{2,8}(?:дцать|десят)|девяносто|сто)$/u
const LONGEST_ANNOUNCEMENT = 80

// Two translations of a book have few whole words in common, but many roots.
export const rootOf = (word: string) => plain(word).slice(0, 5)
const rootsOf = (text: string) => (text.match(/\p{L}{4,}/gu) ?? []).map(rootOf)

// isAnnouncement recognizes «Глава третья», «Эпилог» and a bare «Третья»: what a narrator says only before a chapter.
export function isAnnouncement({ text }: { text: string }): boolean {
   const [first = '', second = ''] = plain(text).match(/[\p{L}\d]+/gu) ?? []
   const isAlone = second === ''
   return (
      text.length <= LONGEST_ANNOUNCEMENT &&
      (PART_ALWAYS.test(first) ||
         (PART.test(first) && NUMBER.test(second)) ||
         (isAlone && (ALONE.test(first) || NUMBER.test(first))))
   )
}

// pauseBefore takes a new file for a long pause, but not the start of the recording: the credits come first there.
export function pauseBefore(phrases: Phrase[], i: number): number {
   const [previous, phrase] = [phrases[i - 1], phrases[i]]
   if (previous === undefined || phrase === undefined) {
      return 0
   }
   return previous.fileId === phrase.fileId ? Math.min(LONGEST_PAUSE, phrase.startMs - previous.endMs) : LONGEST_PAUSE
}

// Words is a text as a row of roots, with the root each of its parts begins at.
export class Words {
   roots: string[] = []
   starts: number[] = []

   constructor(parts: { text: string }[]) {
      for (const { text } of parts) {
         this.starts.push(this.roots.length)
         for (const root of rootsOf(text)) {
            this.roots.push(root)
         }
      }
   }

   before = (at: number, count: number) => new Set(this.roots.slice(Math.max(0, at - Math.round(count)), at))
   after = (at: number, count: number) => new Set(this.roots.slice(at, at + Math.round(count)))
}

// weigh tells how much a root says about its place: «операц» a lot, «котор» nearly nothing.
export function weigh(...texts: string[][]): (root: string) => number {
   const counts = new Map<string, number>()
   let total = 0
   for (const roots of texts) {
      total += roots.length
      for (const root of roots) {
         counts.set(root, (counts.get(root) ?? 0) + 1)
      }
   }
   return (root) => Math.log(1 + total / BLOCK / (counts.get(root) ?? 1))
}

export const cut = (roots: string[], size: number) =>
   Array.from({ length: Math.ceil(roots.length / size) }, (_, i) => new Set(roots.slice(i * size, (i + 1) * size)))

// align finds the longest common way through two texts: pairs of blocks that tell the same, in the same order. The recording
// may be a part of the book, and the file may have a preface nobody reads aloud, so the way begins and ends anywhere.
export function align(book: Set<string>[], speech: Set<string>[], weight: (root: string) => number): [number, number][] {
   const lengthOf = (block: Set<string>) => Math.sqrt([...block].reduce((sum, root) => sum + weight(root) ** 2, 0)) || 1
   const places = new Map<string, number[]>()
   speech.forEach((block, j) => {
      block.forEach((root) => {
         places.set(root, [...(places.get(root) ?? []), j])
      })
   })
   const lengths = speech.map(lengthOf)
   const width = speech.length + 1
   const scores = new Float32Array((book.length + 1) * width)
   const steps = new Uint8Array(scores.length)
   let [best, end] = [0, 0]

   book.forEach((block, i) => {
      const alike = new Float32Array(speech.length)
      for (const root of block) {
         for (const j of places.get(root) ?? []) {
            alike[j] = (alike[j] ?? 0) + weight(root) ** 2
         }
      }
      const length = lengthOf(block)
      for (let j = 1; j < width; j += 1) {
         const at = (i + 1) * width + j
         const options = [
            0,
            (scores[at - width - 1] ?? 0) + (alike[j - 1] ?? 0) / length / (lengths[j - 1] ?? 1) - CHANCE,
            (scores[at - width] ?? 0) - SKIP,
            (scores[at - 1] ?? 0) - SKIP,
         ]
         const score = Math.max(...options)
         scores[at] = score
         steps[at] = options.indexOf(score)
         if (score > best) {
            best = score
            end = at
         }
      }
   })

   const pairs: [number, number][] = []
   const back = [0, width + 1, width, 1]
   for (let at = end; steps[at] !== 0; at -= back[steps[at] ?? 0] ?? 1) {
      if (steps[at] === 1) {
         pairs.push([Math.floor(at / width) - 1, (at % width) - 1])
      }
   }
   return pairs.reverse()
}

// A chapter called only by its number gets the word in the language of its text.
const numbered = ({ title, text }: Section) =>
   `${/\p{Script=Cyrillic}/u.test(text) ? 'Глава' : 'Chapter'} ${title.replace('.', '')}`

// In the contents «Часть первая» often leads to a page with nothing but these words. They go to the chapter after them,
// unless there is one such line for the whole book: that is its title.
function readable(sections: Section[]): Section[] {
   const isParent = (i: number) => (sections[i + 1]?.depth ?? 0) > (sections[i]?.depth ?? 0)
   const ready: Section[] = []
   let heading = ''
   sections.forEach((section, i) => {
      if (rootsOf(section.text).length >= SHORTEST_TEXT) {
         const title = /^(?:\d+|[IVXLC]+)\.?$/.test(section.title) ? numbered(section) : section.title
         ready.push({ ...section, title: heading === '' ? title : `${heading}. ${title}` })
         heading = ''
      } else if (isParent(i) && sections.some(({ depth }, other) => other !== i && depth === section.depth && isParent(other))) {
         heading = section.title
      }
   })
   return ready
}

// sided tells how much more of the words is on the side where they should be than on the other one, from -1 to 1.
function sided(roots: Set<string>, right: Set<string>, wrong: Set<string>, weight: (root: string) => number): number {
   let [sum, total] = [0, 0]
   for (const root of roots) {
      total += weight(root)
      sum += weight(root) * (Number(right.has(root)) - Number(wrong.has(root)))
   }
   return total === 0 ? 0 : sum / total
}

// withAnnouncement moves the beginning back to the words «Глава вторая. Возвращение»: they are a part of the chapter.
export function withAnnouncement(phrases: Phrase[], phrase: number): number {
   for (const back of [0, 2, 1]) {
      const announced = phrases[phrase - back]
      if (announced !== undefined && announced.fileId === phrases[phrase]?.fileId && isAnnouncement(announced)) {
         return phrase - back
      }
   }
   return phrase
}

interface Matched {
   matches: Match[]
   // The first phrase after everything the text and the recording share.
   next: number
   // How much the words around the borders agree: more in the text that was read aloud than in another translation.
   likeness: number
}

// matchChapters finds where the chapters of the text begin in the recording. Nobody has to say «Глава вторая» for that,
// and the two may be different translations.
function matchChapters(sections: Section[], phrases: Phrase[]): Matched {
   const chapters = readable(sections)
   const book = new Words(chapters)
   const speech = new Words(phrases)
   const weight = weigh(book.roots, speech.roots)
   const size = Math.max(BLOCK, Math.ceil(Math.max(book.roots.length, speech.roots.length) / MOST_BLOCKS))
   const pairs = align(cut(book.roots, size), cut(speech.roots, size), weight)
   const [first, last] = [pairs[0], pairs.at(-1)]
   if (first === undefined || last === undefined) {
      return { matches: [], next: 0, likeness: 0 }
   }

   // A border is where the words of the old chapter end and those of the new one begin.
   const findBorder = (start: number) => {
      const block = start / size
      const [pairBook, pairSpeech] = pairs.find(([place]) => place >= block) ?? last
      const guess = (pairSpeech + block - pairBook) * size
      const sides = SPANS.map((span) => ({ span, before: book.before(start, span), after: book.after(start, span) }))
      return phrases
         .flatMap((_, phrase) => {
            const at = speech.starts[phrase] ?? 0
            if (Math.abs(at - guess) > REACH * size) {
               return []
            }
            let [alike, begins] = [0, 0]
            for (const { span, before, after } of sides) {
               const [left, right] = [speech.before(at, span * EXTRA), speech.after(at, span * EXTRA)]
               const beginning = sided(after, right, left, weight)
               begins += beginning / SPANS.length
               alike += (beginning + sided(before, left, right, weight)) / 2 / SPANS.length
            }
            return [{ phrase, begins, score: alike + pauseBefore(phrases, phrase) * PAUSE_WEIGHT }]
         })
         .sort((a, b) => b.score - a.score || b.phrase - a.phrase)
         .map((option) => ({ ...option, phrase: withAnnouncement(phrases, option.phrase) }))
   }

   const isRead = (start: number) => start / size >= first[0] - REACH && start / size <= last[0] + REACH
   let previous = -1
   let begins = 0
   const matches = chapters.flatMap(({ title, text }, i): Match[] => {
      const start = book.starts[i] ?? 0
      const options = isRead(start) ? findBorder(start) : []
      const found = options[0]
      if (found === undefined || found.begins < NOTHING_ALIKE || found.phrase <= previous) {
         return []
      }
      previous = found.phrase
      begins += found.begins
      const second = options.find(({ phrase }) => phrase !== found.phrase)
      const isSure = found.begins >= ALIKE && found.score - (second?.score ?? 0) >= AHEAD
      const before = chapters[i - 1]?.text.slice(-CONTEXT) ?? ''
      return [{ title, phrase: found.phrase, isSure, before, after: text.slice(0, CONTEXT) }]
   })
   const end = speech.starts.findIndex((start) => start >= (last[1] + 1) * size)
   return { matches, next: end === -1 ? phrases.length : end, likeness: begins / Math.max(1, matches.length) }
}

// matchEditions matches the recording with every text of its book and trusts the closest one: with the text that was read
// aloud hardly a chapter is uncertain. Another text adds only what lies outside of that one, as a second volume does.
export function matchEditions(editions: Section[][], phrases: Phrase[]): Matched & { contents: Section[] } {
   const matched = editions.map((contents) => ({ contents, ...matchChapters(contents, phrases) }))
   const most = Math.max(0, ...matched.map(({ matches }) => matches.length))
   const isGuide = ({ matches }: Matched) => matches.length >= most * MOST_CHAPTERS
   const [closest, ...others] = matched.sort((a, b) => Number(isGuide(b)) - Number(isGuide(a)) || b.likeness - a.likeness)
   if (closest === undefined) {
      return { contents: [], matches: [], next: 0, likeness: 0 }
   }
   return others.reduce((all, { matches, next }) => {
      const first = all.matches[0]?.phrase ?? Infinity
      const last = all.matches.at(-1)?.phrase ?? -1
      const added = matches.filter(({ phrase }) => phrase < first - NEAR || (phrase > last + NEAR && phrase >= all.next - NEAR))
      return added.length === 0
         ? all
         : {
              ...all,
              matches: [...all.matches, ...added].sort((a, b) => a.phrase - b.phrase),
              next: Math.max(all.next, next),
           }
   }, closest)
}
