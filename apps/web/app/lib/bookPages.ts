import type { Book, Paginator, Target, TocItem } from 'foliate-js/view.js'
import type { LetterSpan } from '../../shared/links'
import { t } from '~/lib/i18n'
import { count, numberText } from './format'
import { sum } from './numbers'

interface Chapter {
   title: string
   depth: number
   // Its first screen, from 0.
   start: number
}

// BookPages is the whole book cut the way it looks now. A screen is what one turn shows: one page or two side by side.
export interface BookPages {
   // How many screens every section of the file takes.
   sections: number[]
   chapters: Chapter[]
   columns: number
   // Until every section is laid out, the numbers are good for a place on the line and not for the eyes.
   isExact: boolean
}

// Where the reader stands: the screen is counted from the beginning of the section.
export interface Place {
   cfi: string
   fraction: number
   href?: string
   section: number
   screen: number
   // The same with the part of a screen scrolled since: the line of the progress moves together with the text.
   passed: number
   // The page has moved by itself, after a turn of the phone or a change of the look.
   isLayout: boolean
   // What part of the text is on the screen, by sections; a page of pictures has none.
   letters: LetterSpan[]
}

const BYTES_ON_SCREEN = 3000
// A share of a screen that is lost in the division.
const LOST = 0.01

const isAside = (section: Book['sections'][number] | undefined) => section?.linear === 'no'

export const screensOf = ({ sections }: BookPages) => sum(sections)
export const screenOf = ({ sections }: BookPages, { section, screen }: Pick<Place, 'section' | 'screen'>) =>
   sum(sections.slice(0, section)) + Math.max(0, Math.min(screen, (sections[section] ?? 0) - 1))

// sectionAt is the inverse of screenOf.
export function sectionAt({ sections }: BookPages, screen: number): { section: number; screen: number } {
   let rest = Math.max(0, Math.min(screen, sum(sections) - 1))
   const section = sections.findIndex((screens) => {
      if (rest < screens) {
         return true
      }
      rest -= screens
      return false
   })
   return { section: Math.max(0, section), screen: rest }
}

export const chapterAt = ({ chapters }: BookPages, screen: number) => chapters.findLast(({ start }) => start <= screen)

// pageText is what stands on the page: «57», or «57–58» when two are open.
export function pageText({ columns }: BookPages, screen: number): string {
   const first = screen * columns + 1
   return Array.from({ length: columns }, (_, i) => numberText(first + i)).join('–')
}

export function placeText(pages: BookPages, screen: number): string {
   return t('reader.pageOf', { page: pageText(pages, screen), total: numberText(screensOf(pages) * pages.columns) })
}

export function restText(pages: BookPages, screen: number): string {
   if (chapterAt(pages, screen) === undefined) {
      return ''
   }
   const end = pages.chapters.find(({ start }) => start > screen)?.start ?? screensOf(pages)
   const rest = (end - 1 - screen) * pages.columns
   return rest === 0 ? t('reader.chapterEnd') : count(rest, 'reader.pagesLeft')
}

// A chapter is often called only by its number, and alone beside a page it reads as another page.
const titleOf = (label: string) =>
   /^(?:\d+|[IVXLC]+)\.?$/.test(label) ? t('chapters.numbered', { n: label.replace('.', '') }) : label

// linesOf is the contents of the book as one list.
export const linesOf = (items: TocItem[], depth = 0): { label: string; href: string | null; depth: number }[] =>
   items.flatMap(({ label, href, subitems }) => [
      { label: label.replaceAll(/\s+/g, ' ').trim(), href, depth },
      ...linesOf(subitems ?? [], depth + 1),
   ])

export function chaptersOf(book: Book) {
   return linesOf(book.toc ?? []).flatMap(({ label, href, depth }) => {
      const target = href === null ? undefined : book.resolveHref(href)
      return target === null || target === undefined || target.index < 0 || label === ''
         ? []
         : [{ title: titleOf(label), depth, target }]
   })
}

// guessPages takes the sizes of the sections, which are known at once. The pages of a comic are its sections.
export function guessPages(book: Book, isFixed: boolean): BookPages {
   const sections = book.sections.map((section) => {
      if (isAside(section)) {
         return 0
      }
      return isFixed ? 1 : Math.max(1, Math.round(section.size / BYTES_ON_SCREEN))
   })
   const chapters = chaptersOf(book).map(({ title, depth, target }) => ({
      title,
      depth,
      start: sum(sections.slice(0, target.index)),
   }))
   return { sections, chapters, columns: 1, isExact: isFixed }
}

export type Spot = Pick<Place, 'section' | 'screen' | 'passed'>

// What a book that is scrolled tells of its lengths, see bookStrip.ts.
interface Strip {
   ends: () => { top: { index: number; share: number } }
   screensIn: (index: number) => number
   measureAll: (marks: Target[], isStale: () => boolean) => Promise<number[] | undefined>
}

// foliate puts an empty page before a section and after it.
const screenIn = (renderer: Paginator) => renderer.page - 1
const screensIn = (renderer: Paginator) => Math.max(1, renderer.pages - 2)

export function spotInPages(renderer: Paginator, section: number): Spot {
   const screen = screenIn(renderer)
   return { section, screen, passed: screen }
}

export function spotInStrip(strip: Strip, { sections }: Pick<BookPages, 'sections'>): Spot {
   const { index, share } = strip.ends().top
   const screens = Math.max(1, sections[index] ?? 1)
   const passed = share * screens
   return { section: index, screen: Math.min(screens - 1, Math.floor(passed + LOST)), passed }
}

// measurePages lays every section out in a renderer nobody sees and counts its screens: a novel takes half a second.
// It gives up, with undefined, as soon as isStale says that the book looks different already.
export async function measurePages(
   ruler: Paginator,
   book: Book,
   columns: number,
   isStale: () => boolean,
): Promise<BookPages | undefined> {
   const lines = chaptersOf(book)
   const pages: BookPages = { sections: [], chapters: [], columns, isExact: true }
   let isVertical = false
   for (const [index, section] of book.sections.entries()) {
      if (isAside(section)) {
         pages.sections.push(0)
         continue
      }
      await ruler.goTo({ index, anchor: 0 })
      await ruler.getContents()[0]?.doc?.fonts.ready
      if (isStale()) {
         return undefined
      }
      isVertical ||= ruler.sideProp === 'height'
      const before = sum(pages.sections)
      // A section the file has lost shows nothing, and the ruler still holds the one before it.
      const screens = ruler.getContents()[0]?.index === index ? screensIn(ruler) : 1
      pages.sections.push(screens)
      for (const { title, depth, target } of lines.filter((line) => line.target.index === index)) {
         await ruler.goTo(target)
         pages.chapters.push({ title, depth, start: before + Math.max(0, Math.min(screenIn(ruler), screens - 1)) })
      }
   }
   pages.chapters.sort((a, b) => a.start - b.start)
   // Lines that go from the top to the bottom fill the whole screen, and there are never two pages side by side.
   return isVertical ? { ...pages, columns: 1 } : pages
}

// measureStrip does the same for a book that is scrolled, where the screens are only a measure of its length.
export async function measureStrip(strip: Strip, book: Book, isStale: () => boolean): Promise<BookPages | undefined> {
   const lines = chaptersOf(book)
   const shares = await strip.measureAll(
      lines.map(({ target }) => target),
      isStale,
   )
   if (shares === undefined) {
      return undefined
   }
   const sections = book.sections.map((section, index) => (isAside(section) ? 0 : strip.screensIn(index)))
   const chapters = lines.map(({ title, depth, target }, i) => {
      const screens = sections[target.index] ?? 0
      const screen = Math.min(screens - 1, Math.floor((shares[i] ?? 0) * screens + LOST))
      return { title, depth, start: sum(sections.slice(0, target.index)) + Math.max(0, screen) }
   })
   return { sections, chapters: chapters.sort((a, b) => a.start - b.start), columns: 1, isExact: true }
}
