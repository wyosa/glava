import type { Book, FixedLayout, PageMove, Paginator } from 'foliate-js/view.js'
import { beforeEach, describe, expect, test } from 'bun:test'
import { keepPlace, keepSide } from '../../app/lib/bookTurns'

// A paginator of ten pages between two empty ones, which tells of its moves as foliate does.
class Pages extends EventTarget {
   page = 3
   pages = 12
   index = 1
   anchor: unknown = 0
   // Where the finger or the animation ends.
   lands = 3

   render(): void {
      this.#stand('anchor')
   }

   snap(): void {
      this.#stand('snap', this.lands)
   }

   async next(): Promise<void> {
      await Promise.resolve()
      this.#stand('page', this.lands)
   }

   prev = this.next

   async scrollToAnchor(anchor: unknown): Promise<void> {
      this.anchor = anchor
      this.#stand('navigation', typeof anchor === 'number' ? anchor : this.page)
      return Promise.resolve()
   }

   #stand(reason: PageMove['reason'], page = this.page): void {
      this.page = page
      const range = `${reason} ${page}`
      if (reason === 'snap' || reason === 'page') {
         this.anchor = range
      }
      this.dispatchEvent(new CustomEvent('relocate', { detail: { reason, index: this.index, range } }))
   }
}

describe('the place while nobody turns the pages', () => {
   let pages: Pages
   let told: string[]
   let swipes = 0

   beforeEach(async () => {
      pages = new Pages()
      told = []
      swipes = 0
      keepPlace(pages as unknown as Paginator, () => {
         swipes += 1
      })
      pages.addEventListener('relocate', (event) => {
         const { reason } = (event as CustomEvent<PageMove>).detail
         told.push(`${reason} ${pages.page}`)
      })
      await pages.scrollToAnchor(3)
      told = []
   })

   test('a touch that has turned nothing says nothing and leaves the anchor', () => {
      pages.render()
      pages.snap()
      expect(told).toEqual(['anchor 3'])
      expect(pages.anchor).toBe(3)
      expect(swipes).toBe(0)
   })

   test('a swipe is a turn of the page', () => {
      pages.lands = 4
      pages.snap()
      expect(told).toEqual(['snap 4'])
      expect(pages.anchor).toBe('snap 4')
      expect(swipes).toBe(1)
   })

   test('a page that was turning while the phone was goes back to its place', async () => {
      pages.lands = 7
      const turn = (pages as unknown as Paginator).next()
      pages.render()
      await turn
      expect(pages.page).toBe(3)
      expect(pages.anchor).toBe(3)
      expect(told).toEqual(['anchor 3'])
      // The next one turns as usual.
      pages.lands = 4
      await pages.next()
      expect(told.at(-1)).toBe('page 4')
   })

   test('the empty page before the next section is not a place', () => {
      pages.lands = 11
      pages.snap()
      expect(told).toEqual([])
      expect(swipes).toBe(1)
   })
})

// Pictures in pairs, the cover alone, which know their side only after an opening, as in foliate.
class Pictures {
   sections = [0, 1, 2, 3, 4].map((size) => ({ size }))
   spread: number | object = 0
   side = 'right'
   opened = 0
   getContents = () => [{}]

   get index(): number {
      return Number(this.spread) * 2 - (this.side === 'left' ? 1 : 0)
   }

   getSpreadOf(section: { size: number }) {
      return { index: Math.ceil(section.size / 2), side: section.size % 2 === 1 ? 'left' : 'right' }
   }

   async goToSpread(spread: number | object, side: string): Promise<void> {
      if (spread !== this.spread) {
         this.spread = spread
         this.side = side
         this.opened += 1
      }
      return Promise.resolve()
   }

   async goTo(index: number): Promise<void> {
      const { index: spread, side } = this.getSpreadOf(this.sections[index]!)
      return this.goToSpread(spread, side)
   }
}

test('a comic knows which picture of an open pair it has come to', async () => {
   const comic = new Pictures()
   keepSide(comic as unknown as FixedLayout, comic as unknown as Book)
   for (const index of [1, 2, 1, 3, 4, 0]) {
      await comic.goTo(index)
      expect(comic.index).toBe(index)
   }
   const { opened } = comic
   await comic.goTo(0)
   expect(comic.opened).toBe(opened)
})
