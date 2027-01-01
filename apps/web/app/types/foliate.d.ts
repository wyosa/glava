// foliate-js has no types of its own; this is the part of it the reader uses.
declare module 'foliate-js/view.js' {
   export interface TocItem {
      label: string
      // A heading over a few chapters may lead nowhere by itself.
      href: string | null
      subitems?: TocItem[] | null
   }

   export interface Target {
      index: number
      anchor?: number | ((doc: Document) => unknown)
   }

   export interface Book {
      toc?: TocItem[] | null
      sections: {
         size: number
         linear?: string
         // The document of a section is only for reading: nothing in it runs or loads.
         createDocument?: () => Promise<Document>
         // The address of its file for a frame, until unload.
         load?: () => unknown
         unload?: () => void
         resolveHref?: (href: string) => string
      }[]
      transformTarget?: EventTarget
      resolveHref: (href: string) => Target | null | undefined
      isExternal?: (href: string) => boolean
   }

   export function makeBook(file: File): Promise<Book>

   export interface Relocation {
      cfi: string
      fraction: number
      section: { current: number }
      range?: Range | null
      tocItem?: TocItem | null
   }

   // What the view asks of whatever shows the text.
   export interface Renderer {
      goTo: (target: Target) => Promise<void>
      prev: () => Promise<void>
      next: () => Promise<void>
      // There is no document for a moment while the file of a section is being read.
      getContents: () => { doc: Document | null; index: number }[]
      focusView: () => void
      destroy: () => void
      remove: () => void
   }

   // A share of a section or a part of its text.
   export type Anchor = number | Range | Element

   // Where the pages have come to. snap: a finger has let them go, page: they were turned, navigation: a jump, anchor: a new
   // layout.
   export interface PageMove {
      reason: 'snap' | 'page' | 'navigation' | 'selection' | 'anchor'
      index: number
      range: Range
   }

   // Cuts one section at a time into pages.
   export class Paginator extends HTMLElement implements Renderer {
      readonly page: number
      readonly pages: number
      // Where the next page is: a text that is written from the top to the bottom is cut into pages by its height.
      readonly sideProp: 'width' | 'height'
      open(book: Book): void
      goTo(target: Target): Promise<void>
      prev(): Promise<void>
      next(): Promise<void>
      getContents(): { doc: Document | null; index: number }[]
      render(): void
      // Puts the pages straight after a finger, and turns them when it was fast or went far enough.
      snap(vx: number, vy: number): void
      scrollToAnchor(anchor: Anchor, isSelected?: boolean): Promise<void>
      focusView(): void
      setStyles(css: [before: string, after: string]): void
      destroy(): void
   }

   type Side = 'left' | 'right' | 'center'

   // Shows a book of pictures, two at a time where there is room.
   export interface FixedLayout extends Renderer {
      // The section the person is at.
      readonly index: number
      getSpreadOf: (section: Book['sections'][number]) => { index: number; side: Side } | undefined
      goToSpread: (spread: number, side: Side, reason?: string) => Promise<void>
   }

   export class View extends HTMLElement {
      book: Book
      language: { canonical?: string; direction?: string; isCJK?: boolean }
      // A book of pictures is shown by a renderer of another kind, which knows only goTo.
      isFixedLayout: boolean
      renderer: Renderer
      open(book: Book): Promise<void>
      close(): void
      init(place: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>
      goTo(target: string): Promise<unknown>
      prev(): Promise<void>
      next(): Promise<void>
      goLeft(): Promise<void>
      goRight(): Promise<void>
      getCFI(index: number, range: Range): string
      getProgressOf(index: number, range: Range): { tocItem?: TocItem | null }
      // Where every section begins, in shares of the book, and the end of the last one.
      getSectionFractions(): number[]
   }
}
