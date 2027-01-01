import type { Book, Target } from 'foliate-js/view.js'
import type { FrameLook, SectionFrame } from '~/lib/bookFrame'
import type { ScrolledLayout } from '~/lib/readerLook'
import { heightOf, sectionFrames, watchHeight } from '~/lib/bookFrame'
import { letterUnder, seenIn, topOf } from '~/lib/bookText'
import { sum } from '~/lib/numbers'

// A book that is scrolled is one long strip: its sections stand one under another, and the person never comes to an end of
// one. Only those near the screen are open, the others are empty boxes of the same height.

interface Seen {
   index: number
   range: Range
}

interface Hooks {
   // The section is in a frame, and it may be there only to be measured.
   onFrame: (doc: Document) => void
   onSection: (doc: Document, index: number) => void
   onScroll: () => void
   // Every section on the screen, the upper one first. layout: the strip has moved by itself.
   onPlace: (seen: Seen[], reason: 'jump' | 'scroll' | 'layout') => void
}

interface Box {
   element: HTMLElement
   height: number
   // Measured, not guessed by the size of the file.
   isExact: boolean
   // The box has the height of what is in its frame.
   isFitted: boolean
   // Notes and the like, which the book keeps out of its text, take a place only when a link leads there.
   isShown: boolean
   frame?: SectionFrame
   opened?: Promise<Document | undefined>
   doc?: Document
   // The height of the text in the frame.
   text: number
   // The height the box will take when the strip stands still.
   waiting?: number
}

// What keeps its place on the screen when the heights around it change: a share of a section or a part of its text, and
// how far from the top of the screen it is.
interface Hold {
   index: number
   at: number | Range | Element
   y: number
}

// The space under a section, in pixels.
const TRAIL = 24
const SMALLEST_PICTURE = 120
// In screens: how far ahead the sections are opened, and how far away they are let go.
const AHEAD = 6
const AWAY = 10
// The strip stands still when it has not moved for this long.
const REST = 200
// What a person does moves the strip within this time, and what the strip does by itself is told within that.
const HAND = 300
const ECHO = 1000
const NEAR = 2
// A guess for the height of a section while nothing is measured.
const BYTES_ON_SCREEN = 3000

const clamp = (share: number) => Math.min(1, Math.max(0, share))

export type Strip = ReturnType<typeof makeStrip>

export function makeStrip({ sections }: Book, hooks: Hooks) {
   const element = document.createElement('div')
   element.className = 'relative size-full overflow-hidden'
   const scroller = document.createElement('div')
   scroller.className =
      'size-full overflow-x-hidden overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)] outline-none'
   // Some browsers keep the text in its place by themselves, and two corrections are one too many.
   scroller.style.setProperty('overflow-anchor', 'none')
   scroller.tabIndex = -1
   // The sections nobody has come to yet are measured here.
   const bench = document.createElement('div')
   bench.className = 'invisible absolute top-0 left-0 h-0 overflow-hidden'
   element.append(scroller, bench)

   const isText = (index: number) => sections[index]?.linear !== 'no'
   const boxes: Box[] = sections.map((_, index) => {
      const box = document.createElement('div')
      box.className = 'relative overflow-hidden'
      scroller.append(box)
      return { element: box, height: 0, isExact: false, isFitted: false, isShown: isText(index), text: 0 }
   })
   const openSection = sectionFrames({ sections }, hooks.onFrame)

   let look: FrameLook = { column: 0, picture: 0, css: ['', ''] }
   let lead = 0
   let hold: Hold = { index: 0, at: 0, y: 0 }
   let isGone = false
   // The section the last jump waits for.
   let target: number | undefined
   let jumps = 0

   const screen = () => scroller.clientHeight
   const shownHeight = ({ isShown, height }: Box) => (isShown ? height : 0)
   const topOfBox = (index: number) => sum(boxes.slice(0, index).map(shownHeight))
   // The end of the text stays in place while the box waits for its height: who scrolls back comes to the end first.
   const topOfText = (index: number) => {
      const { height, text } = boxes[index]!
      return topOfBox(index) + height - TRAIL - text
   }

   function boxAt(y: number): number {
      let bottom = 0
      const last = boxes.findLastIndex((box) => shownHeight(box) > 0)
      const found = boxes.findIndex((box) => {
         bottom += shownHeight(box)
         return bottom > y
      })
      return Math.max(0, found === -1 ? last : found)
   }

   function write(box: Box, height: number): void {
      box.height = height
      box.element.style.height = `${shownHeight(box)}px`
   }

   function fit(box: Box, height: number): void {
      box.waiting = undefined
      box.isExact = true
      box.isFitted = box.doc !== undefined
      if (box.height !== height) {
         write(box, height)
      }
   }

   // guess gives the sections nobody has measured the height they should have by those that are measured.
   function guess(): void {
      const known = [...boxes.entries()].filter(([, box]) => box.isExact)
      const bytes = sum(known.map(([index]) => sections[index]!.size))
      const isEnough = bytes > BYTES_ON_SCREEN
      const density = isEnough ? sum(known.map(([, box]) => box.height)) / bytes : screen() / BYTES_ON_SCREEN
      for (const [index, box] of boxes.entries()) {
         if (!box.isExact) {
            write(box, lead + TRAIL + Math.round(sections[index]!.size * density))
         }
      }
   }

   // Where the strip has scrolled to by itself; the event of any other scrolling is of the person.
   let own = 0
   let ownAt = -Infinity
   let isMoving = false
   let stop = () => {}
   let still: Promise<void> = Promise.resolve()

   // A screen that has changed moves the strip too, and then the text has to come back to its place: dress does it.
   let size = ''
   const sizeNow = () => `${scroller.offsetWidth}x${scroller.offsetHeight}`
   let fingers = 0
   // The bar at the side is pulled with a mouse, which then says nothing until it is let go.
   let isPressed = false
   let touchedAt = -Infinity
   const isHeld = () => fingers > 0 || isPressed || performance.now() - touchedAt < HAND
   // An iPhone scrolls aside of the page and tells of places the strip has left already, even of those under its end. Taken
   // for the person, they would become the place in the book.
   const isPushed = () => {
      if (size !== sizeNow() || Math.abs(scroller.scrollTop - own) < 1) {
         return false
      }
      return isMoving || isHeld() || performance.now() - ownAt > ECHO
   }
   function move(): void {
      own = Number.NaN
      if (!isMoving) {
         isMoving = true
         still = new Promise((resolve) => {
            stop = resolve
         })
      }
      restLater()
   }

   function placeOf({ index, at }: Hold): number {
      if (typeof at === 'number') {
         return topOfBox(index) + at * boxes[index]!.height
      }
      const top = topOf(at)
      return top === undefined ? topOfBox(index) : topOfText(index) + top
   }

   function pin(): void {
      const end = scroller.scrollHeight - screen()
      const top = Math.max(0, Math.min(end, placeOf(hold) - hold.y))
      if (Math.abs(top - scroller.scrollTop) >= 1) {
         scroller.scrollTop = Math.round(top)
         ownAt = performance.now()
      }
      own = scroller.scrollTop
   }

   function seen(): Seen[] {
      const from = scroller.scrollTop + lead
      const to = scroller.scrollTop + screen()
      return boxes.flatMap((box, index) => {
         if (box.doc === undefined || shownHeight(box) === 0) {
            return []
         }
         const top = topOfText(index)
         return top + box.text > from && top < to ? [{ index, range: seenIn(box.doc, from - top + 1, to - top) }] : []
      })
   }

   function holdAt(index: number, at: Range): void {
      hold = { index, at, y: 0 }
      hold.y = placeOf(hold) - scroller.scrollTop
   }

   // One letter is found at once, so a strip that runs knows its place in every frame.
   function findLetter(): void {
      const line = scroller.scrollTop + lead
      const index = boxAt(line)
      const { doc, height } = boxes[index]!
      const letter = doc && letterUnder(doc, line - topOfText(index))
      if (letter === undefined) {
         hold = { index, at: (line - topOfBox(index)) / Math.max(1, height), y: lead }
      } else {
         holdAt(index, letter)
      }
   }

   function findHold(): void {
      findLetter()
      const [upper] = seen()
      if (upper?.index === hold.index && !upper.range.collapsed) {
         holdAt(upper.index, upper.range)
      }
   }

   // Another height over the screen moves the text, and to put the text back means to take the strip out of the hands of the
   // person: an iPhone stops a strip that runs by itself. So over the screen heights change only while the strip stands. A
   // section that is being read already grows at once: what has changed in it is rather below.
   function resize(index: number, height: number): void {
      const box = boxes[index]!
      // The event of a scrolling comes a moment after it, and a strip pinned meanwhile would jump back.
      if (isPushed()) {
         move()
      }
      const upper = boxAt(scroller.scrollTop)
      if (isMoving && (index < upper || (index === upper && !box.isFitted))) {
         box.waiting = height
         return
      }
      fit(box, height)
      if (!isMoving) {
         pin()
      }
   }

   function settle(): void {
      isMoving = false
      for (const box of boxes) {
         if (box.waiting !== undefined) {
            fit(box, box.waiting)
         }
      }
      pin()
      stop()
   }

   function measure(index: number): void {
      const box = boxes[index]!
      if (box.doc !== undefined && box.frame !== undefined) {
         box.text = heightOf(box.doc)
         box.frame.element.style.height = `${box.text}px`
         resize(index, lead + box.text + TRAIL)
      }
   }

   // A place is told only when its section is open, and until then the strip remembers why it has moved.
   let untold: 'jump' | 'scroll' | undefined
   function tell(reason: 'jump' | 'scroll' | 'layout'): void {
      const now = seen()
      if (now[0]?.index === boxAt(scroller.scrollTop + lead)) {
         untold = undefined
         hooks.onPlace(now, reason)
      } else if (reason !== 'layout') {
         untold = reason
      }
   }

   let telling: ReturnType<typeof setTimeout> | undefined
   function tellLater(): void {
      clearTimeout(telling)
      telling = setTimeout(() => {
         if (!isMoving) {
            pin()
            fill()
            tell(untold ?? 'layout')
         }
      }, REST)
   }

   let resting: ReturnType<typeof setTimeout> | undefined
   function restLater(): void {
      clearTimeout(resting)
      resting = setTimeout(() => {
         // A finger that lies still holds the strip.
         if (isMoving && fingers === 0) {
            findHold()
            settle()
            fill()
            tell('scroll')
         }
      }, REST)
   }

   function touch(): void {
      touchedAt = performance.now()
   }
   function watchHands(place: Document | HTMLElement): void {
      const onTouch = (event: Event) => {
         fingers = (event as TouchEvent).touches.length
         touch()
         restLater()
      }
      for (const type of ['touchstart', 'touchend', 'touchcancel']) {
         place.addEventListener(type, onTouch, { passive: true })
      }
      const onPointer = (event: Event) => {
         const { pointerType, buttons } = event as PointerEvent
         isPressed = pointerType === 'mouse' && buttons > 0
         touch()
      }
      for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
         place.addEventListener(type, onPointer, { passive: true })
      }
      for (const type of ['wheel', 'keydown']) {
         place.addEventListener(type, touch, { passive: true })
      }
   }
   watchHands(scroller)

   const focusView = () => {
      scroller.focus({ preventScroll: true })
   }

   async function open(index: number): Promise<Document | undefined> {
      const box = boxes[index]!
      if (box.opened === undefined) {
         const frame = openSection(index, box.element, look)
         frame.element.style.bottom = `${TRAIL}px`
         box.frame = frame
         box.opened = frame.doc.then((doc) => {
            if (box.frame !== frame) {
               return undefined
            }
            if (doc === undefined) {
               // A section the file has lost takes no place.
               resize(index, 0)
               return undefined
            }
            box.doc = doc
            hooks.onSection(doc, index)
            watchHands(doc)
            measure(index)
            watchHeight(doc, () => {
               measure(index)
               tellLater()
            })
            return doc
         })
      }
      return box.opened
   }

   function letGo(box: Box): void {
      const isFocused = box.frame !== undefined && document.activeElement === box.frame.element
      box.frame?.drop()
      box.frame = undefined
      box.opened = undefined
      box.doc = undefined
      box.isFitted = false
      // The arrows of the keyboard go on from where they are.
      if (isFocused && !isGone) {
         focusView()
      }
   }

   // fill opens the sections around the screen, the nearest first, and lets go of the far ones.
   function fill(): void {
      const from = scroller.scrollTop
      let bottom = 0
      const distances = boxes.map((box) => {
         const top = bottom
         bottom += shownHeight(box)
         return box.isShown ? Math.max(0, top - from - screen(), from - bottom) : Infinity
      })
      for (const [index, box] of boxes.entries()) {
         if (index !== hold.index && index !== target && distances[index]! > AWAY * screen()) {
            letGo(box)
         }
      }
      const near = [...boxes.keys()].filter((index) => distances[index]! <= AHEAD * screen())
      for (const index of near.sort((a, b) => distances[a]! - distances[b]!)) {
         void open(index)
      }
   }

   let isDrawing = false
   scroller.addEventListener('scroll', () => {
      if (isPushed()) {
         move()
      } else if (!(Math.abs(scroller.scrollTop - own) < 1)) {
         tellLater()
      }
      if (!isDrawing) {
         isDrawing = true
         requestAnimationFrame(() => {
            isDrawing = false
            if (!isGone) {
               if (isMoving && size === sizeNow()) {
                  findLetter()
               }
               fill()
               hooks.onScroll()
            }
         })
      }
   })

   async function goTo({ index, anchor }: Target): Promise<void> {
      if (boxes[index] === undefined) {
         return
      }
      const jump = ++jumps
      target = index
      const doc = await open(index)
      // Another jump has begun meanwhile.
      if (jump !== jumps || isGone) {
         return
      }
      target = undefined
      for (const [other, box] of boxes.entries()) {
         box.isShown = isText(other) || other === index
         write(box, box.height)
      }
      const found = typeof anchor === 'function' ? doc && anchor(doc) : anchor
      const at = (found ?? 0) as Hold['at']
      hold = { index, at, y: typeof at === 'number' ? 0 : lead }
      guess()
      settle()
      fill()
      tell('jump')
   }

   async function scrollOn(isBack: boolean): Promise<void> {
      const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
      const top = (isBack ? -1 : 1) * (screen() - lead)
      // The scrolling begins a moment later, and a strip pinned meanwhile would not go anywhere.
      move()
      scroller.scrollBy({ top, behavior: isCalm ? 'auto' : 'smooth' })
      return Promise.resolve()
   }

   // survey measures a section, open or not, and tells where the marks in it are, in shares of its height.
   async function survey(index: number, marks: Target['anchor'][]): Promise<number[]> {
      const opened = await boxes[index]!.opened
      const frame = opened ? undefined : openSection(index, bench, look)
      const doc = opened ?? (await frame?.doc)
      const height = doc ? lead + heightOf(doc) + TRAIL : 0
      const shares = marks.map((mark) => {
         const at = typeof mark === 'function' ? doc && mark(doc) : mark
         return typeof at === 'object' && at !== null ? (topOf(at as Element) ?? 0) / height : Number(at ?? 0)
      })
      frame?.drop()
      if (opened !== undefined) {
         measure(index)
      } else if (!isGone) {
         resize(index, height)
      }
      return shares
   }

   return {
      element,
      goTo,
      focusView,
      prev: async () => scrollOn(true),
      next: async () => scrollOn(false),
      getContents: () => boxes.flatMap(({ doc }, index) => (doc ? [{ index, doc }] : [])),
      remove: () => element.remove(),
      isMoving: () => isMoving,

      // ends tells which sections are at the top of the screen and at its bottom, and how much of them is over it.
      ends: () => {
         const top = scroller.scrollTop
         const bottom = top + screen()
         const shareAt = (index: number, y: number) => ({
            index,
            share: clamp((y - topOfBox(index)) / Math.max(1, boxes[index]!.height)),
         })
         const lower = shareAt(boxAt(bottom), bottom)
         // The end of the book comes when the last words do, though they are at the bottom.
         const isEnd = sum(boxes.map(shownHeight)) - bottom <= NEAR
         return { top: isEnd ? { ...lower, share: 1 } : shareAt(boxAt(top + lead), top), bottom: lower }
      },

      screensIn: (index: number) => Math.max(1, Math.round(boxes[index]!.height / Math.max(1, screen()))),

      // measureAll makes all the heights exact, the nearest first, and tells where the marks are. It waits while the person
      // scrolls and gives up, with undefined, as soon as isStale says so.
      measureAll: async (marks: Target[], isStale: () => boolean): Promise<number[] | undefined> => {
         const shares = marks.map(() => 0)
         const order = [...boxes.keys()].filter(isText)
         for (const index of order.sort((a, b) => Math.abs(a - hold.index) - Math.abs(b - hold.index))) {
            await still
            if (isGone || isStale()) {
               return undefined
            }
            const inside = [...marks.keys()].filter((mark) => marks[mark]!.index === index)
            const found = await survey(
               index,
               inside.map((mark) => marks[mark]!.anchor),
            )
            for (const [i, mark] of inside.entries()) {
               shares[mark] = found[i] ?? 0
            }
         }
         return isGone || isStale() ? undefined : shares
      },

      dress: (layout: ScrolledLayout, css: FrameLook['css']) => {
         // The text is laid out for the new screen already, and where it stood only the last hold knows.
         isMoving = false
         stop()
         own = scroller.scrollTop
         ownAt = performance.now()
         size = sizeNow()
         lead = layout.lead
         look = { column: layout.column, picture: Math.max(SMALLEST_PICTURE, screen() - 2 * lead), css }
         bench.style.width = `${scroller.clientWidth}px`
         for (const box of boxes) {
            box.isExact = false
            box.waiting = undefined
            if (box.doc !== undefined) {
               box.frame?.dress(look)
            }
         }
         for (const index of boxes.keys()) {
            measure(index)
         }
         guess()
         pin()
         fill()
         tellLater()
      },

      destroy: () => {
         isGone = true
         clearTimeout(resting)
         clearTimeout(telling)
         stop()
         for (const box of boxes) {
            letGo(box)
         }
      },
   }
}
