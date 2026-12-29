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
      // The document of a section is only for reading: nothing in it runs or loads.
      sections: { size: number; linear?: string; createDocument?: () => Promise<Document> }[]
      transformTarget?: EventTarget
      resolveHref: (href: string) => Target | null | undefined
   }

   export function makeBook(file: File): Promise<Book>

   export interface Relocation {
      cfi: string
      fraction: number
      section: { current: number }
      range?: Range | null
      tocItem?: TocItem | null
   }

   // Lays one section out at a time. All its sizes are pixels along the way the text goes.
   export class Paginator extends HTMLElement {
      readonly scrolled: boolean
      readonly page: number
      readonly pages: number
      readonly start: number
      readonly end: number
      readonly size: number
      readonly viewSize: number
      open(book: Book): void
      goTo(target: Target): Promise<void>
      // The distance is in pixels.
      prev(distance?: number): Promise<void>
      next(distance?: number): Promise<void>
      // There is no document for a moment while the file of a section is being read.
      getContents(): { doc: Document | null; index: number }[]
      render(): void
      focusView(): void
      setStyles(css: [before: string, after: string]): void
      destroy(): void
   }

   export class View extends HTMLElement {
      book: Book
      language: { canonical?: string; direction?: string; isCJK?: boolean }
      // A book of pictures is shown by a renderer of another kind, which knows only goTo.
      isFixedLayout: boolean
      renderer: Paginator
      open(book: File): Promise<void>
      close(): void
      init(place: { lastLocation?: string | null; showTextStart?: boolean }): Promise<void>
      goTo(target: string): Promise<unknown>
      prev(): Promise<void>
      next(): Promise<void>
      goLeft(): Promise<void>
      goRight(): Promise<void>
   }
}
