import type { FileType } from '#shared/books'
import type { TextPlace } from '#shared/links'

// A book may have several texts: other translations and editions, or volumes.
interface WithTexts<File extends { id: string; type: FileType }> {
   files: File[]
   progress: { chosenTextId: string | null; lastTextId: string | null } | null
}

export const textsOf = <File extends { type: FileType }>({ files }: { files: File[] }): File[] =>
   files.filter(({ type }) => type === 'epub')

// textTitle is the name an editor gave to a text, or the one its file came with.
export const textTitle = ({ title, name }: { title: string | null; name: string }): string =>
   title ?? name.replace(/\.epub$/i, '')

// readyText is the text "Read" opens without a question: the only one or the one the person has chosen for good.
export function readyText<File extends { id: string; type: FileType }>(book: WithTexts<File>): File | undefined {
   const texts = textsOf(book)
   return texts.length > 1 ? texts.find(({ id }) => id === book.progress?.chosenTextId) : texts[0]
}

// usualText is the text of a reader that is not told which one to open.
export function usualText<File extends { id: string; type: FileType }>(book: WithTexts<File>): File | undefined {
   const texts = textsOf(book)
   return readyText(book) ?? texts.find(({ id }) => id === book.progress?.lastTextId) ?? texts[0]
}

interface KnownPlace {
   cfi: string | null
   section: number | null
   at: number | null
   updatedAt: string
}

interface KnownProgress {
   // A book kept for offline by an older version of the app has one place, in the only text there was.
   texts?: (KnownPlace & { fileId: string })[]
   textCfi: string | null
   textSection: number | null
   textAt: number | null
   updatedAt: string
}

// placeIn is what the server says about the place in a text.
export function placeIn(progress: KnownProgress | null | undefined, textId: string): KnownPlace | undefined {
   if (!progress) {
      return undefined
   }
   const { texts, textCfi, textSection, textAt, updatedAt } = progress
   return texts === undefined
      ? { cfi: textCfi, section: textSection, at: textAt, updatedAt }
      : texts.find(({ fileId }) => fileId === textId)
}

// targetOf is where to open the text: at the page, or at the place the voice has come to since.
export const targetOf = ({ cfi, section, at }: Omit<KnownPlace, 'updatedAt'>): string | TextPlace | null =>
   section === null || at === null ? cfi : { section, at }
