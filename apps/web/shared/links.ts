// A place in the text that does not depend on the screen: the section of the EPUB, by its number in the spine, and the
// share of the letters of the section before the place. The server and the reader count letters alike and nothing else:
// spaces, tags and signs differ between the file and the page.
export interface TextPlace {
   section: number
   at: number
}

// A piece of a section, in the same shares: what a screen shows or a phrase takes.
export interface LetterSpan {
   section: number
   from: number
   to: number
}

export interface VoicePlace {
   fileId: string
   ms: number
}

// A phrase of the recording and where it stands in the text. The links of a book go in the order of the recording, and in
// the text they never go back.
export interface Link extends TextPlace, VoicePlace {
   // The same place as a share of the whole book.
   percent: number
}

// A recording that comes this far through the text is of the whole book: the rest is notes and an afterword.
const WHOLE = 0.75

const isAfter = (a: TextPlace, b: TextPlace) => a.section > b.section || (a.section === b.section && a.at > b.at)

// linkAt finds the phrase that sounds at a moment. What comes before the first linked phrase, the credits, belongs to it.
export function linkAt(links: Link[], { fileId, ms }: VoicePlace): Link | undefined {
   const inFile = links.findLast((link) => link.fileId === fileId && link.ms <= ms)
   if (inFile !== undefined) {
      return inFile
   }
   const next = links.findIndex((link) => link.fileId === fileId)
   return next === -1 ? undefined : (links[next - 1] ?? links[next])
}

// isInside tells whether the text has what sounds at a moment. The second volume does not have what is read from the first.
export function isInside(links: Link[], { fileId, ms }: VoicePlace): boolean {
   const last = links.findLastIndex((link) => link.fileId === fileId && link.ms <= ms)
   return last === -1 ? links.findIndex((link) => link.fileId === fileId) > 0 : last < links.length - 1
}

// voiceAt finds the phrase to listen from: the one that sounds at the place, or the next one at the beginning of a chapter,
// where the last one is still of the chapter before. It answers with nothing when the recording ends before the place, as
// the first part of a book does.
export function voiceAt(links: Link[], place: TextPlace): VoicePlace | undefined {
   const last = links.findLast((link) => !isAfter(link, place))
   const next = links.find((link) => isAfter(link, place))
   if (last === undefined) {
      // Before the first phrase there are the cover and the title, and the recording begins in its own way too.
      return next && { fileId: next.fileId, ms: 0 }
   }
   if (next === undefined && isAfter(place, last)) {
      return undefined
   }
   const { fileId, ms } = next === undefined || last.section === place.section ? last : next
   return { fileId, ms }
}

export const isWhole = (links: Link[]): boolean => (links.at(-1)?.percent ?? 0) >= WHOLE
