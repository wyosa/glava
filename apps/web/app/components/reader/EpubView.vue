<script setup lang="ts">
import type { Book, FixedLayout, Paginator, Relocation, Renderer, Target, TocItem, View } from 'foliate-js/view.js'
import type { TextPlace } from '#shared/links'
import type { BookPages, Place, Spot } from '~/lib/bookPages'
import type { ReadSection, Span } from '~/lib/bookSearch'
import type { Picked } from '~/lib/bookSelection'
import type { Strip } from '~/lib/bookStrip'
import type { ReaderLook } from '~/lib/readerLook'
import { promiseTimeout, useDebounceFn, useElementSize, useEventListener } from '@vueuse/core'
import { makeBook } from 'foliate-js/view.js'
import {
   chaptersOf,
   guessPages,
   measurePages,
   measureStrip,
   screensOf,
   sectionAt,
   spotInPages,
   spotInStrip,
} from '~/lib/bookPages'
import { boxOf, deselect, isSelected, pickedIn, watchSelection } from '~/lib/bookSelection'
import { makeStrip } from '~/lib/bookStrip'
import { isNoteMark, letterAt, lettersOf, noteAt, rangeOf, readSections } from '~/lib/bookText'
import { keepPlace, keepSide } from '~/lib/bookTurns'
import { epubStyle, followAlign } from '~/lib/epubStyle'
import { pageLayout, scrolledLayout } from '~/lib/readerLook'
import { wheelTurns } from '~/lib/wheelTurns'

// start is where the book opens: at a page seen before, at a place the voice has reached, or at the beginning.
// covered: a window hangs over the text, and the next tap only closes it.
const { file, start, look, covered } = defineProps<{
   file: File
   start: string | TextPlace | null
   look: ReaderLook
   covered?: boolean
}>()
const emit = defineEmits<{
   toc: [TocItem[]]
   pages: [BookPages]
   relocate: [Place]
   scroll: [Spot]
   tap: []
   turn: []
   // A link inside the book leads to a note, which is short enough to read here, or to another place.
   note: [{ lines: string[]; href: string }]
   follow: [href: string]
   // Words are selected, or nothing is any more.
   select: [Picked | undefined]
   release: []
   // A key leads to an end of the book.
   jump: [screen: number]
   fail: []
}>()

const EDGE = 0.3
// A finger that moved further has turned the page, and one that stayed longer has selected a word.
const TAP_DISTANCE = 10
const TAP_TIME = 400
const CLICK_AFTER_TOUCH = 800
// A second click within this time selects a word.
const DOUBLE_CLICK = 250
// A finger that went this far to a side turns a page of pictures; the other pages follow the finger by themselves.
const SWIPE_DISTANCE = 40
const MEASURE_AFTER = 250
const FRAME_WITHIN = 100

const frame = useTemplateRef<HTMLElement>('frame')
const { width, height } = useElementSize(frame)
// Only a text that scrolls goes up to the edges of a phone, under its clock; pages stand between them.
const { height: barHeight } = useElementSize(useTemplateRef('bar'))
const isFixedLayout = ref(false)
const isScrolled = computed(() => look.flow === 'scrolled' && !isFixedLayout.value)
let book: Book | undefined
// The view belongs to foliate. It cuts the book into pages with its own renderer, and a book that is scrolled is shown by
// the strip in place of that one.
let view: View | undefined
let strip: Strip | undefined
let paginator: Paginator | undefined
// The pages are counted in a copy of the book: foliate throws the files of a section away when one of its renderers is
// done with them, though another may be opening them.
let ruler: { renderer: Paginator; book: Book } | undefined
let pages: BookPages | undefined
let reason = ''
// Where the person has come to, to open the book there again when it is cut into pages or put together. A page may begin
// earlier, and the place would slide back with every change.
let here = start
let isOpenedAnew = false

type Step = (view: View) => Promise<void>
// In a book that is read from the right to the left the next page is at the left.
const left: Step = async (now) => now.goLeft()
const right: Step = async (now) => now.goRight()
const back: Step = async (now) => now.prev()
const on: Step = async (now) => now.next()

// foliate is deaf while a page is being turned, so the last step asked for meanwhile waits here.
let turned: View | undefined
let waiting: Step | undefined
async function turn(step: Step): Promise<void> {
   emit('turn')
   dropSelection()
   const now = view
   if (now === undefined) {
      return
   }
   if (turned === now) {
      waiting = step
      return
   }
   // A page of pictures that another one has overtaken never says that it is there.
   turned = now.isFixedLayout ? undefined : now
   await step(now).catch(console.error)
   if (turned === now) {
      const next = waiting
      turned = waiting = undefined
      if (next !== undefined) {
         await turn(next)
      }
   }
}

const sizeNow = () => ({ width: width.value, height: height.value })

function dress(renderer: Paginator): void {
   const { columns, column, gap, margin } = pageLayout(look, sizeNow())
   renderer.setAttribute('margin', `${margin}px`)
   renderer.setAttribute('gap', `${gap}%`)
   renderer.setAttribute('max-column-count', String(columns))
   renderer.setAttribute('max-inline-size', `${column}px`)
   renderer.setStyles(epubStyle(look))
}

const dressStrip = () => strip?.dress(scrolledLayout(look, sizeNow(), barHeight.value), epubStyle(look))

// foliate lays the text out anew at every change of size, the very first one too, and fails while the file of the section
// is still being read. Nothing is lost without that: a section is laid out as soon as it is there.
function skipUnread(renderer: Paginator): void {
   const render = renderer.render.bind(renderer)
   renderer.render = () => {
      if (renderer.getContents()[0]?.doc?.body) {
         render()
      }
   }
}

async function count(isStale: () => boolean): Promise<BookPages | undefined> {
   if (strip !== undefined && book !== undefined) {
      return measureStrip(strip, book, isStale)
   }
   if (ruler === undefined) {
      return undefined
   }
   dress(ruler.renderer)
   return measurePages(ruler.renderer, ruler.book, pageLayout(look, sizeNow()).columns, isStale)
}

// The count goes on aside while the book is open. A newer one waits until the older has given up.
let counts = 0
let counted: Promise<void> = Promise.resolve()
function countPages(): void {
   const turnOf = ++counts
   const isStale = () => turnOf !== counts
   counted = counted.then(async () => {
      const next = isStale() ? undefined : await count(isStale).catch(console.error)
      if (next) {
         pages = next
         emit('pages', next)
         tellSpot()
      }
   })
}
const countLater = useDebounceFn(countPages, MEASURE_AFTER)

function applyLook(): void {
   // A change between pages and scrolling opens the book anew.
   if (view === undefined || pages === undefined || view.isFixedLayout || isScrolled.value !== (strip !== undefined)) {
      return
   }
   counts++
   pages = { ...pages, isExact: false }
   emit('pages', pages)
   if (paginator !== undefined) {
      dress(paginator)
   }
   dressStrip()
   void countLater()
}

// While the strip is being scrolled, the numbers go along.
function tellSpot(): void {
   if (strip !== undefined && pages !== undefined) {
      emit('scroll', spotInStrip(strip, pages))
   }
}

// foliate forgets a jump that another one overtakes, so whoever waits for it is let go here.
let overtake = () => {}
async function travel(jump: Promise<unknown> | undefined): Promise<void> {
   overtake()
   await Promise.race([
      jump,
      new Promise<void>((resolve) => {
         overtake = resolve
      }),
   ])
}

const docs = () => view?.renderer.getContents().flatMap(({ doc }) => doc ?? []) ?? []

// Every section has a selection of its own, and the browser lets several of them stay.
function dropSelection(except?: Document): void {
   for (const doc of docs()) {
      if (doc !== except) {
         deselect(doc)
      }
   }
}

function onSelection(doc: Document, range: Range | undefined): void {
   const section = view?.renderer.getContents().find((shown) => shown.doc === doc)?.index
   // A page of pictures may have words too, but no place the server would know.
   const isText = section !== undefined && view?.isFixedLayout === false
   emit('select', range && isText ? pickedIn(section, range) : undefined)
}

// A tap at an edge turns the page, a tap in the middle shows or hides the panels.
function tap(x: number): 'turned' | undefined {
   // A tap beside the words that are selected, or beside a window, only takes them away.
   if (covered || docs().some(isSelected)) {
      dropSelection()
      emit('release')
      return undefined
   }
   const part = x / window.innerWidth
   if (strip !== undefined || (part > EDGE && part < 1 - EDGE)) {
      emit('tap')
      return undefined
   }
   void turn(part < 0.5 ? left : right)
   return 'turned'
}

const steps: Record<string, Step> = { ArrowLeft: left, PageUp: back, ArrowRight: right, PageDown: on }
function isForBook(event: KeyboardEvent): boolean {
   // A slider, a button and a window have uses of their own for these keys.
   const owner = event.key === ' ' ? 'button, [role=dialog]' : '[role=dialog]'
   const isTaken = event.defaultPrevented || (event.target instanceof Element && event.target.closest(owner) !== null)
   // With these the browser goes to another page or another tab.
   return !isTaken && !event.altKey && !event.ctrlKey && !event.metaKey
}

function onKey(event: KeyboardEvent): void {
   if (!isForBook(event)) {
      return
   }
   if (event.key === 'Escape') {
      dropSelection()
      emit('release')
      return
   }
   const spaceStep = event.shiftKey ? back : on
   const step = event.key === ' ' ? spaceStep : steps[event.key]
   const isEnd = event.key === 'End'
   if (step !== undefined) {
      // The browser would scroll the strip once more by itself.
      if (strip !== undefined) {
         event.preventDefault()
      }
      void turn(step)
   } else if (pages !== undefined && (isEnd || event.key === 'Home')) {
      // The browser would take the strip there as if it was read up to that place, without a way back.
      event.preventDefault()
      emit('jump', isEnd ? screensOf(pages) - 1 : 0)
   }
}

// The click after a touch may land in the next section, when the touch has opened it.
let touchedAt = -Infinity
const isAfterTouch = () => performance.now() - touchedAt <= CLICK_AFTER_TOUCH

interface Touched {
   x: number
   y: number
   time: number
}

// Over an enlarged page the person looks around.
const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1

const turnOf = wheelTurns()
function onWheel(event: WheelEvent): void {
   // With Ctrl the browser makes the page larger, and the strip scrolls by itself.
   if (strip !== undefined || event.ctrlKey || isZoomed()) {
      return
   }
   // Every frame counts the time from its own beginning.
   const { timeOrigin } = (event.view ?? window).performance
   const way = turnOf({ deltaX: event.deltaX, deltaY: event.deltaY, time: timeOrigin + event.timeStamp })
   if (way !== undefined) {
      void turn(way === 'on' ? on : back)
   }
}

// A page of pictures does not follow the finger: foliate only shows it.
function swipe(from: Touched, { screenX, screenY }: Touch): void {
   const [dx, dy] = [screenX - from.x, screenY - from.y]
   if (view?.isFixedLayout === true && !isZoomed() && Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > 2 * Math.abs(dy)) {
      void turn(dx > 0 ? left : right)
   }
}

// Every section is a document in a frame of its own, and its events do not reach the page.
function onSection(doc: Document): void {
   const isText = ({ target }: Event) =>
      !(target instanceof doc.defaultView!.Element && target.closest('a')) && doc.getSelection()?.isCollapsed !== false
   // A page of pictures is shrunk to the screen, and its events count in its own pixels.
   const fromFrame = (x: number) => {
      const element = doc.defaultView?.frameElement
      const box = element?.getBoundingClientRect()
      return element && box ? box.left + (x * box.width) / element.clientWidth : x
   }

   // An iPhone sends no click for a tap on plain text, so a touch is read by itself, and its click, if one comes, is not.
   let touch: Touched | undefined
   doc.addEventListener('touchstart', ({ touches: [first], touches, timeStamp }) => {
      // A finger that stops a running text asks for nothing else.
      const isAlone = touches.length === 1 && strip?.isMoving() !== true
      touch = first && isAlone ? { x: first.screenX, y: first.screenY, time: timeStamp } : undefined
   })
   const onTouchEnd = (event: TouchEvent) => {
      const [last] = event.changedTouches
      touchedAt = performance.now()
      const isTap =
         touch !== undefined &&
         last !== undefined &&
         Math.hypot(last.screenX - touch.x, last.screenY - touch.y) < TAP_DISTANCE &&
         event.timeStamp - touch.time < TAP_TIME
      // foliate puts the page straight after a touch and would take the turn back, so it does not hear of this one.
      if (isTap && isText(event) && tap(fromFrame(last.clientX)) === 'turned') {
         event.stopPropagation()
      } else if (!isTap && touch !== undefined && last !== undefined) {
         swipe(touch, last)
      }
   }
   doc.defaultView?.addEventListener('touchend', onTouchEnd, { capture: true })
   // The click that takes a selection off does nothing else. By the time of the click the selection is gone already.
   let isTakingOff = false
   doc.addEventListener(
      'pointerdown',
      () => {
         isTakingOff = docs().some(isSelected)
         dropSelection(doc)
      },
      { capture: true },
   )
   let clicking: ReturnType<typeof setTimeout> | undefined
   doc.addEventListener('click', (event) => {
      clearTimeout(clicking)
      if (isAfterTouch() || isTakingOff || !isText(event)) {
         return
      }
      const x = fromFrame(event.clientX)
      // Over the words it may be the first click of two, and the page must not turn away from under the second.
      if (event.target === doc.body || event.target === doc.documentElement) {
         tap(x)
      } else {
         clicking = setTimeout(tap, DOUBLE_CLICK, x)
      }
   })
   doc.addEventListener('dblclick', () => {
      clearTimeout(clicking)
   })
   watchSelection(doc, (range) => {
      onSelection(doc, range)
   })
   doc.addEventListener('keydown', onKey)
   doc.addEventListener('wheel', onWheel, { passive: true })
}

// The word that was looked for stays marked in its section, and so do the words an answer is about.
type Mark = 'found' | 'asked'
const marked = new Map<Mark, Span>()
function drawMarks(): void {
   for (const { doc, index } of view?.renderer.getContents() ?? []) {
      // Older browsers show the page without the mark.
      const frameWindow = doc?.defaultView
      if (!doc || !frameWindow?.CSS.highlights) {
         continue
      }
      frameWindow.CSS.highlights.clear()
      // A page of pictures has no number here.
      for (const [name, span] of [...marked].filter(([, { section }]) => section === index)) {
         frameWindow.CSS.highlights.set(name, new frameWindow.Highlight(rangeOf(doc, span)))
      }
   }
}
function mark(name: Mark, span: Span | undefined): void {
   if (span === undefined) {
      marked.delete(name)
   } else {
      marked.set(name, span)
   }
   drawMarks()
}

const placeTarget = (place: TextPlace): Target => ({ index: place.section, anchor: (doc) => letterAt(doc, place) })

function onRelocate({ cfi: at, fraction, section: { current: section }, tocItem, range }: Relocation): void {
   const isPicture = view?.isFixedLayout === true
   const isLayout = isOpenedAnew || reason === 'anchor'
   if (!isLayout) {
      here = at
   }
   emit('relocate', {
      ...(paginator && !isPicture ? spotInPages(paginator, section) : { section, screen: 0, passed: 0 }),
      cfi: at,
      fraction,
      href: tocItem?.href ?? undefined,
      isLayout,
      letters: range && !isPicture ? [lettersOf(section, range)] : [],
   })
}

const placeInStrip: Parameters<typeof makeStrip>[1]['onPlace'] = (seen, why) => {
   const [upper] = seen
   if (view === undefined || strip === undefined || pages === undefined || upper === undefined) {
      return
   }
   const { index, share } = strip.ends().bottom
   const [from = 0, to = 1] = view.getSectionFractions().slice(index, index + 2)
   const cfi = view.getCFI(upper.index, upper.range)
   const isLayout = isOpenedAnew || why === 'layout'
   if (!isLayout) {
      here = cfi
   }
   emit('relocate', {
      ...spotInStrip(strip, pages),
      cfi,
      fraction: Math.min(1, from + (to - from) * share),
      href: view.getProgressOf(upper.index, upper.range).tocItem?.href ?? undefined,
      isLayout,
      letters: seen.filter(({ range }) => !range.collapsed).map(({ index: section, range }) => lettersOf(section, range)),
   })
   if (why === 'scroll') {
      emit('turn')
   }
}

// findNote reads the note a link leads to, unless it leads to another place of the text.
async function findNote(link: Element, href: string): Promise<string[] | undefined> {
   const target = isNoteMark(link) ? book?.resolveHref(href) : undefined
   if (target === undefined || target === null || typeof target.anchor !== 'function') {
      return undefined
   }
   const doc = await book?.sections[target.index]?.createDocument?.()
   const element = doc && target.anchor(doc)
   // The document is of this page, not of the frame: no other window has made its elements.
   return element instanceof Element ? noteAt(element) : undefined
}

async function openLink(link: Element, href: string): Promise<void> {
   const lines = await findNote(link, href).catch(() => undefined)
   if (lines === undefined) {
      emit('follow', href)
   } else {
      emit('note', { lines, href })
   }
}

const languageOf = ({ language: { canonical = '', direction = '', isCJK } }: View) => ({
   lang: canonical,
   dir: isCJK === true ? '' : direction,
})

// A section with nothing in it has no page at all in foliate, and a turn there goes over two sections.
function giveHeight({ body }: Document): void {
   if (body.childElementCount === 0 && body.textContent.trim() === '') {
      body.append(body.ownerDocument.createElement('br'))
   }
}

// The view tells its sections their language, and without one no word is hyphenated: that makes other pages.
function speak({ documentElement }: Document, { lang, dir }: ReturnType<typeof languageOf>): void {
   documentElement.lang ||= lang
   documentElement.dir ||= dir
}

// What the view does with the links of its own sections.
function onStripLink(event: MouseEvent, index: number): void {
   const link = (event.target as Element).closest('a[href]')
   if (link === null || book === undefined) {
      return
   }
   event.preventDefault()
   const address = link.getAttribute('href') ?? ''
   const href = book.sections[index]?.resolveHref?.(address) ?? address
   if (book.isExternal?.(href) === true) {
      window.open(address, '_blank')
   } else {
      void openLink(link, href)
   }
}

function showStrip(host: HTMLElement, now: View, shown: Book): void {
   const language = languageOf(now)
   strip = makeStrip(shown, {
      onFrame: (doc) => speak(doc, language),
      onSection: (doc, index) => {
         doc.addEventListener('click', (event) => onStripLink(event, index))
         onSection(doc)
         drawMarks()
      },
      onScroll: tellSpot,
      onPlace: placeInStrip,
   })
   strip.element.addEventListener('click', ({ clientX }) => tap(clientX))
   host.append(strip.element)
   now.renderer.remove()
   now.renderer = strip
   dressStrip()
}

async function showPages(host: HTMLElement, now: View): Promise<void> {
   paginator = now.renderer as Paginator
   if (now.isFixedLayout) {
      keepSide(now.renderer as FixedLayout, now.book)
   } else {
      skipUnread(paginator)
      keepPlace(paginator, () => emit('turn'))
   }
   now.addEventListener('load', (event) => {
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      giveHeight(doc)
      onSection(doc)
      drawMarks()
   })
   now.addEventListener('link', (event) => {
      event.preventDefault()
      const { a, href } = (event as CustomEvent<{ a: Element; href: string }>).detail
      void openLink(a, href)
   })
   // The view passes the place on without the reason, so this listener has to come first.
   paginator.addEventListener(
      'relocate',
      (event) => {
         reason = (event as CustomEvent<{ reason: string }>).detail.reason
      },
      { capture: true },
   )
   now.addEventListener('relocate', (event) => {
      onRelocate((event as CustomEvent<Relocation>).detail)
   })
   now.addEventListener('click', (event) => {
      if (!isAfterTouch()) {
         tap(event.clientX)
      }
   })
   // The space around the text is not in its frame.
   now.addEventListener('wheel', onWheel, { passive: true })
   host.append(now)
   if (now.isFixedLayout) {
      return
   }
   paginator.toggleAttribute('animated', !matchMedia('(prefers-reduced-motion: reduce)').matches)
   dress(paginator)
   ruler = { renderer: document.createElement('foliate-paginator') as Paginator, book: await makeBook(file) }
   skipUnread(ruler.renderer)
   followAlign(ruler.book)
   ruler.renderer.classList.add('invisible', 'absolute', 'inset-0')
   const language = languageOf(now)
   ruler.renderer.addEventListener('load', (event) => {
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      giveHeight(doc)
      speak(doc, language)
   })
   ruler.renderer.open(ruler.book)
   host.append(ruler.renderer)
}

const hasShown = (renderer: Renderer | undefined) => renderer !== undefined && renderer.getContents().length > 0

async function goToStart(now: View): Promise<void> {
   await (here === null || typeof here === 'string'
      ? now.init({ lastLocation: here, showTextStart: true })
      : now.renderer.goTo(placeTarget(here)))
}

async function show(host: HTMLElement): Promise<void> {
   book ??= await openBook()
   const now = document.createElement('foliate-view') as View
   now.classList.add('block', 'size-full')
   await now.open(book)
   view = now
   isFixedLayout.value = now.isFixedLayout
   pages = guessPages(book, now.isFixedLayout)
   emit('pages', pages)
   if (isScrolled.value) {
      showStrip(host, now, book)
   } else {
      await showPages(host, now)
   }
   await goToStart(now).catch(console.error)
   // The place was in a section the file has lost, and without this the book would never open again.
   if (strip === undefined && !hasShown(now.renderer)) {
      await now.init({ showTextStart: true })
   }
   // The arrows of the keyboard scroll only what has the focus.
   if (!now.isFixedLayout && document.activeElement === document.body) {
      now.renderer.focusView()
   }
   countPages()
}

async function openBook(): Promise<Book> {
   const opened = await makeBook(file)
   followAlign(opened)
   // A section the file has lost cannot be turned over: foliate would show the end of the one before it instead. It goes
   // around what the book keeps out of its text.
   for (const section of opened.sections) {
      if (section.size === 0) {
         section.linear = 'no'
      }
   }
   emit('toc', opened.toc ?? [])
   return opened
}

function close(): void {
   counts++
   // What foliate has shown nothing in yet has nothing to destroy and fails.
   if (strip !== undefined || hasShown(paginator)) {
      view?.close()
   }
   if (hasShown(ruler?.renderer)) {
      ruler?.renderer.destroy()
   }
   view?.remove()
   ruler?.renderer.remove()
   view = strip = paginator = ruler = undefined
}

// foliate paints the page a frame after it was dressed, and fails when there is no page any more. A tab nobody looks at has
// no frames to wait for.
const nextFrame = async () =>
   Promise.race([new Promise((resolve) => requestAnimationFrame(resolve)), promiseTimeout(FRAME_WITHIN)])

// One opening at a time: the look may change while the book is still being opened.
let opening: Promise<void> = Promise.resolve()
function open(): void {
   opening = opening.then(async () => {
      const isShown = view !== undefined && isScrolled.value === (strip !== undefined)
      if (frame.value === null || isShown) {
         return
      }
      try {
         isOpenedAnew = view !== undefined
         if (isOpenedAnew) {
            await nextFrame()
         }
         close()
         await show(frame.value)
      } catch (error) {
         console.error(error)
         emit('fail')
      } finally {
         isOpenedAnew = false
      }
   })
}

onMounted(open)
watch(() => look.flow, open)
onBeforeUnmount(close)

// The brightness is a veil over the book, and nothing has to be laid out anew for it.
const layout = computed(() => JSON.stringify({ ...look, brightness: 0 }))
watch([layout, width, height, barHeight], applyLook)
useEventListener(window, 'keydown', onKey)

let sections: Promise<ReadSection[]> | undefined

defineExpose({
   goTo: async (target: string) => travel(view?.goTo(target)),
   goToPlace: async (place: TextPlace) => travel(view?.renderer.goTo(placeTarget(place))),
   goToWord: async (span: Span) => {
      mark('found', span)
      await travel(view?.renderer.goTo({ index: span.section, anchor: (doc) => rangeOf(doc, span) }))
   },
   unmark: () => {
      mark('found', undefined)
   },
   markAsked: (span: Span | undefined) => {
      mark('asked', span)
   },
   dropSelection: () => {
      dropSelection()
   },
   // Where the words are on the screen; nothing when they have been turned or scrolled away.
   boxOf: (span: Span) => {
      const doc = view?.renderer.getContents().find(({ index }) => index === span.section)?.doc
      const columns = strip === undefined ? pageLayout(look, sizeNow()).columns : 1
      const screen = frame.value?.getBoundingClientRect()
      return doc?.body && screen ? boxOf(rangeOf(doc, span), screen, columns) : undefined
   },
   // The whole text, for the search. It is read once, when somebody looks for something.
   read: async () => {
      sections ??= book ? readSections(book, chaptersOf(book)) : Promise.resolve([])
      return sections
   },
   goToScreen: async (screen: number) => {
      if (view === undefined || pages === undefined) {
         return
      }
      const at = sectionAt(pages, screen)
      const screens = pages.sections[at.section] ?? 1
      // foliate counts from the first page to the last one, and the strip from the beginning to the end.
      const share = at.screen / Math.max(1, strip === undefined ? screens - 1 : screens)
      await travel(view.renderer.goTo({ index: at.section, anchor: share }))
   },
})
</script>

<template>
   <div
      data-book
      class="bg-page pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      :class="!isScrolled && 'pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'"
   >
      <div ref="bar" class="absolute h-[env(safe-area-inset-top)]" />
      <div ref="frame" class="relative size-full" />
   </div>
</template>
