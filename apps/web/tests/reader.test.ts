import type { Book, Paginator, Target } from 'foliate-js/view.js'
import type { BookPages } from '../app/lib/bookPages'
import { describe, expect, test } from 'bun:test'
import {
   chapterAt,
   guessPages,
   measurePages,
   measureStrip,
   pageText,
   placeText,
   restText,
   screenOf,
   sectionAt,
   spotInStrip,
} from '../app/lib/bookPages'
import { defaultLook, isDefault, pageLayout, scrolledLayout, shareOf } from '../app/lib/readerLook'

const pages: BookPages = {
   sections: [1, 10, 0, 5],
   chapters: [
      { title: 'Глава 1', depth: 0, start: 1 },
      { title: 'Глава 2', depth: 0, start: 11 },
   ],
   columns: 1,
   isExact: true,
}

describe('pages of a book', () => {
   test('a place becomes a screen of the book and back', () => {
      expect(screenOf(pages, { section: 1, screen: 3 })).toBe(4)
      expect(sectionAt(pages, 4)).toEqual({ section: 1, screen: 3 })
      // The section of notes takes no screens.
      expect(sectionAt(pages, 11)).toEqual({ section: 3, screen: 0 })
      expect(sectionAt(pages, 99)).toEqual({ section: 3, screen: 4 })
   })

   test('the empty pages around a section count as its own', () => {
      expect(screenOf(pages, { section: 1, screen: -1 })).toBe(1)
      expect(screenOf(pages, { section: 1, screen: 10 })).toBe(10)
   })

   test('the words under the text', () => {
      expect(chapterAt(pages, 0)).toBeUndefined()
      expect(restText(pages, 0)).toBe('')
      expect(placeText(pages, 1)).toBe('2 of 16')
      expect(restText(pages, 8)).toBe('2 pages left in the chapter')
      expect(restText(pages, 10)).toBe('End of the chapter')
      expect(restText(pages, 15)).toBe('End of the chapter')
   })

   test('two pages side by side have two numbers', () => {
      const spread = { ...pages, columns: 2 }
      expect(pageText(spread, 1)).toBe('3–4')
      expect(placeText(spread, 1)).toBe('3–4 of 32')
      expect(restText(spread, 8)).toBe('4 pages left in the chapter')
   })

   test('before the count the sizes of the sections stand for it', () => {
      const targets: Record<string, Target | null> = { a: { index: 1 }, b: { index: 2 }, gone: null }
      const book: Book = {
         sections: [{ size: 400 }, { size: 30_000 }, { size: 9000 }, { size: 9000, linear: 'no' }],
         toc: [
            { label: ' 1 ', href: 'a', subitems: [{ label: 'Утро', href: 'b' }] },
            { label: 'Нет такой', href: 'gone' },
            { label: 'Часть без ссылки', href: null, subitems: [{ label: 'Вечер', href: 'b' }] },
         ],
         resolveHref: (href) => targets[href],
      }
      expect(guessPages(book, false)).toEqual({
         sections: [1, 10, 3, 0],
         chapters: [
            { title: 'Chapter 1', depth: 0, start: 1 },
            { title: 'Утро', depth: 1, start: 11 },
            { title: 'Вечер', depth: 1, start: 11 },
         ],
         columns: 1,
         isExact: false,
      })
      expect(guessPages(book, true)).toMatchObject({ sections: [1, 1, 1, 0], isExact: true })
   })
})

test('a text that is written from the top to the bottom has no two pages side by side', async () => {
   const book = { sections: [{ size: 1 }, { size: 1 }], resolveHref: () => null } as unknown as Book
   const countIn = async (sideProp: 'width' | 'height') => {
      let index = 0
      const ruler = {
         page: 1,
         pages: 6,
         sideProp,
         goTo: async (target: Target) => {
            index = target.index
            return Promise.resolve()
         },
         getContents: () => [{ index, doc: { fonts: { ready: Promise.resolve() } } }],
      }
      const counted = await measurePages(ruler as unknown as Paginator, book, 2, () => false)
      return counted && placeText(counted, 1)
   }
   expect(await countIn('width')).toBe(placeText({ ...pages, sections: [4, 4], columns: 2 }, 1))
   expect(await countIn('height')).toBe(placeText({ ...pages, sections: [4, 4], columns: 1 }, 1))
})

describe('a book that is scrolled', () => {
   const book: Book = {
      sections: [{ size: 400 }, { size: 30_000 }, { size: 9000, linear: 'no' }, { size: 9000 }],
      toc: [
         { label: 'Утро', href: '1' },
         { label: 'Полдень', href: '1.5' },
         { label: 'Примечания', href: '2' },
         { label: 'Вечер', href: '3' },
      ],
      resolveHref: (href) => ({ index: Math.floor(Number(href)), anchor: Number(href) % 1 }),
   }
   const at = (index: number, share: number) => ({
      ends: () => ({ top: { index, share } }),
      screensIn: (section: number) => [1, 10, 7, 3][section] ?? 0,
      measureAll: async (marks: Target[]) => marks.map(({ anchor }) => Number(anchor)),
   })

   test('its length is counted in screens, and the notes outside of the text take none', async () => {
      expect(await measureStrip(at(0, 0), book, () => false)).toEqual({
         sections: [1, 10, 0, 3],
         chapters: [
            { title: 'Утро', depth: 0, start: 1 },
            { title: 'Полдень', depth: 0, start: 6 },
            { title: 'Примечания', depth: 0, start: 11 },
            { title: 'Вечер', depth: 0, start: 11 },
         ],
         columns: 1,
         isExact: true,
      })
   })

   test('a look that has changed meanwhile makes the count useless', async () => {
      const given = { ...at(0, 0), measureAll: async () => undefined }
      expect(await measureStrip(given, book, () => true)).toBeUndefined()
   })

   test('the place is a screen, and the line goes on between two of them', () => {
      expect(spotInStrip(at(1, 0.25), pages)).toEqual({ section: 1, screen: 2, passed: 2.5 })
      // Where a screen was asked for, it is there, whatever the division has lost.
      expect(spotInStrip(at(1, 0.7 - 1e-9), pages).screen).toBe(7)
      expect(spotInStrip(at(1, 1), pages)).toEqual({ section: 1, screen: 9, passed: 10 })
      expect(spotInStrip(at(2, 0.5), pages)).toEqual({ section: 2, screen: 0, passed: 0.5 })
   })
})

describe('layout of a page', () => {
   const computer = { width: 1440, height: 900 }
   const phone = { width: 393, height: 852 }

   test('a wide screen shows two pages, a narrower page is alone', () => {
      expect(pageLayout(defaultLook, computer).columns).toBe(2)
      const narrow = { ...defaultLook, width: { paginated: 50, scrolled: null } }
      expect(pageLayout(narrow, computer)).toMatchObject({ columns: 1, column: 720 - 64 })
   })

   test('pages and scrolling keep widths of their own', () => {
      const look = { ...defaultLook, width: { paginated: 50, scrolled: 80 } }
      expect(shareOf(look, computer)).toBe(50)
      expect(shareOf({ ...look, flow: 'scrolled' }, computer)).toBe(80)
      expect(scrolledLayout({ ...look, flow: 'scrolled' }, computer).column).toBe(1440 * 0.8 - 2 * 64)
   })

   test('the text never gets narrower than a phone', () => {
      const look = { ...defaultLook, width: { paginated: 1, scrolled: null } }
      expect(shareOf(look, computer)).toBe(28)
   })

   test('a chosen width is no longer the default look', () => {
      expect(isDefault({ ...defaultLook })).toBe(true)
      expect(isDefault({ ...defaultLook, width: { ...defaultLook.width, scrolled: 61 } })).toBe(false)
   })

   test('a phone has margins, up to none, and no width', () => {
      const look = { ...defaultLook, width: { paginated: 50, scrolled: 50 } }
      expect(shareOf(look, phone)).toBe(100)
      expect(pageLayout({ ...look, margin: 40 }, phone)).toMatchObject({ columns: 1, column: 353 })
      expect(pageLayout({ ...look, margin: 0 }, phone)).toMatchObject({ column: 393, gap: 0 })
   })

   test('a text that scrolls begins below the clock of a phone and keeps the margins', () => {
      const look = { ...defaultLook, flow: 'scrolled' as const, margin: 40 }
      expect(scrolledLayout(look, phone)).toMatchObject({ column: 313 })
      expect(scrolledLayout(look, phone, 59).lead).toBe(scrolledLayout(look, phone).lead + 59)
      expect(scrolledLayout(look, { width: 852, height: 393 }).column).toBe(772)
   })

   test('a phone that lies shows two pages with a space between them', () => {
      const { columns, gap } = pageLayout({ ...defaultLook, margin: 0 }, { width: 852, height: 393 })
      expect(columns).toBe(2)
      expect((gap / 100) * 852).toBeCloseTo(24)
   })
})
