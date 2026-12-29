import type { Book, Paginator, TocItem } from 'foliate-js/view.js'
import type { LetterSpan } from '../../shared/links'
import { t } from '~/lib/i18n'
import { count, numberText } from './format'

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
   isStart: boolean
   isEnd: boolean
   // The page has moved by itself, after a turn of the phone or a change of the look.
   isLayout: boolean
   // A link, a line of the contents or the slider has brought here, not a turn of a page.
   isJump: boolean
   // What part of the text is on the screen; a page of pictures has none.
   letters?: LetterSpan
}

const BYTES_ON_SCREEN = 3000
// The last line may stop this many pixels before the end.
const NEAR = 2

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)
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

const linesOf = (items: TocItem[], depth = 0): { label: string; href: string | null; depth: number }[] =>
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

export type Spot = Pick<Place, 'screen' | 'passed' | 'isStart' | 'isEnd'>

export function placeIn(renderer: Paginator): Spot {
   if (!renderer.scrolled) {
      const screen = renderer.page - 1
      return { screen, passed: screen, isStart: renderer.page <= 1, isEnd: renderer.page >= renderer.pages - 2 }
   }
   const isStart = renderer.start <= NEAR
   const isEnd = renderer.viewSize - renderer.end <= NEAR
   const passed = isEnd && !isStart ? screensIn(renderer) - 1 : renderer.start / renderer.size
   return { screen: Math.round(passed), passed, isStart, isEnd }
}

// foliate puts an empty page before a section and after it.
function screensIn(renderer: Paginator): number {
   const screens = renderer.scrolled ? Math.ceil((renderer.viewSize - NEAR) / renderer.size) : renderer.pages - 2
   return Math.max(1, screens)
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
      const before = sum(pages.sections)
      // A section the file has lost shows nothing, and the ruler still holds the one before it.
      const screens = ruler.getContents()[0]?.index === index ? screensIn(ruler) : 1
      pages.sections.push(screens)
      for (const { title, depth, target } of lines.filter((line) => line.target.index === index)) {
         await ruler.goTo(target)
         const { screen } = placeIn(ruler)
         pages.chapters.push({ title, depth, start: before + Math.max(0, Math.min(screen, screens - 1)) })
      }
   }
   pages.chapters.sort((a, b) => a.start - b.start)
   return pages
}
