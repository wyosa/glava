<script setup lang="ts">
import type { Book, Paginator, Relocation, Target, TocItem, View } from 'foliate-js/view.js'
import type { TextPlace } from '#shared/links'
import type { BookPages, Place, Spot } from '~/lib/bookPages'
import type { ReadSection, Span } from '~/lib/bookSearch'
import type { ReaderLook } from '~/lib/readerLook'
import { useDebounceFn, useElementSize, useEventListener } from '@vueuse/core'
import { makeBook } from 'foliate-js/view.js'
import { chaptersOf, guessPages, measurePages, placeIn, sectionAt } from '~/lib/bookPages'
import { isNoteMark, letterAt, lettersOf, noteAt, rangeOf, readSections } from '~/lib/bookText'
import { epubStyle, followAlign } from '~/lib/epubStyle'
import { watchPull } from '~/lib/pull'
import { pageLayout } from '~/lib/readerLook'

// start is where the book opens: at a page seen before, at a place the voice has reached, or at the beginning.
const { file, start, look } = defineProps<{ file: File; start: string | TextPlace | null; look: ReaderLook }>()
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
   fail: []
}>()

const EDGE = 0.3
// A finger that moved further has turned the page, and one that stayed longer has selected a word.
const TAP_DISTANCE = 10
const TAP_TIME = 400
const CLICK_AFTER_TOUCH = 800
const MEASURE_AFTER = 250
// A little later than foliate itself looks where the scrolling has stopped, and how far it may miss, in pixels.
const LOOK_AFTER = 350
const MISS = 4

const frame = useTemplateRef<HTMLElement>('frame')
const { width, height } = useElementSize(frame)
let view: View | undefined
// The pages are counted in a copy of the book: foliate throws the files of a section away when one of its renderers is
// done with them, though another may be opening them.
let ruler: { renderer: Paginator; book: Book } | undefined
let pages: BookPages | undefined
let reason = ''

function turn(isBack: boolean): void {
   emit('turn')
   void (isBack ? view?.goLeft() : view?.goRight())
}

function dress(renderer: Paginator): void {
   const { columns, column, gap, margin } = pageLayout(look, { width: width.value, height: height.value })
   renderer.setAttribute('margin', `${margin}px`)
   renderer.setAttribute('gap', `${gap}%`)
   renderer.setAttribute('max-column-count', String(columns))
   renderer.setAttribute('flow', look.flow)
   renderer.setAttribute('max-inline-size', `${column}px`)
   renderer.setStyles(epubStyle(look))
}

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

// The count goes on aside while the book is open. A newer one waits until the older has given up.
let counts = 0
let counted: Promise<void> = Promise.resolve()
function countPages(): void {
   const count = ++counts
   counted = counted.then(async () => {
      if (view === undefined || ruler === undefined || count !== counts) {
         return
      }
      dress(ruler.renderer)
      const { columns } = pageLayout(look, { width: width.value, height: height.value })
      const next = await measurePages(ruler.renderer, ruler.book, columns, () => count !== counts).catch(console.error)
      if (next) {
         pages = next
         emit('pages', next)
      }
   })
}
const countLater = useDebounceFn(countPages, MEASURE_AFTER)

function applyLook(): void {
   if (view === undefined || pages === undefined || view.isFixedLayout) {
      return
   }
   counts++
   pages = { ...pages, isExact: false }
   emit('pages', pages)
   dress(view.renderer)
   void countLater()
}

// A chapter that fits the screen has nothing to scroll, so without this the book seems to stand still.
const pull = watchPull(
   () => (view?.renderer.scrolled === true ? placeIn(view.renderer) : undefined),
   (isBack) => {
      emit('turn')
      void (isBack ? view?.prev() : view?.next())
   },
)

// foliate forgets a jump that another one overtakes, so whoever waits for it is let go here.
let overtake = () => {}
async function travel(jump: Promise<unknown>): Promise<void> {
   overtake()
   await Promise.race([
      jump,
      new Promise<void>((resolve) => {
         overtake = resolve
      }),
   ])
}

// A tap at an edge turns the page, a tap in the middle shows or hides the panels.
function tap(x: number): 'turned' | undefined {
   const part = x / window.innerWidth
   if (look.flow === 'scrolled' || (part > EDGE && part < 1 - EDGE)) {
      emit('tap')
      return undefined
   }
   turn(part < 0.5)
   return 'turned'
}

const keys: Record<string, boolean> = { ArrowLeft: true, PageUp: true, ArrowRight: false, PageDown: false }
function onKey(event: KeyboardEvent): void {
   const isBack = event.key === ' ' ? event.shiftKey : keys[event.key]
   // A slider, a button and a window have uses of their own for these keys.
   const owner = event.key === ' ' ? 'button, [role=dialog]' : '[role=dialog]'
   const isTaken = event.defaultPrevented || (event.target instanceof Element && event.target.closest(owner) !== null)
   // With these the browser goes to another page or another tab.
   const isShortcut = event.altKey || event.ctrlKey || event.metaKey
   if (isBack !== undefined && !isTaken && !isShortcut) {
      turn(isBack)
   }
}

// The click after a touch may land in the next section, when the touch has opened it.
let touchedAt = -Infinity

// Every section is a document in a frame of its own, and its events do not reach the page.
function onSection(doc: Document): void {
   const isText = ({ target }: Event) =>
      !(target instanceof doc.defaultView!.Element && target.closest('a')) && doc.getSelection()?.isCollapsed !== false
   const fromFrame = (x: number) => (doc.defaultView?.frameElement?.getBoundingClientRect().left ?? 0) + x

   // An iPhone sends no click for a tap on plain text, so a touch is read by itself, and its click, if one comes, is not.
   let touch: { x: number; y: number; time: number } | undefined
   doc.addEventListener('touchstart', ({ touches: [first], touches, timeStamp }) => {
      touch = first && touches.length === 1 ? { x: first.screenX, y: first.screenY, time: timeStamp } : undefined
      pull.touchStart(touches)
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
      }
      // A finger that selects words moves too.
      if (doc.getSelection()?.isCollapsed !== false) {
         pull.touchEnd(last)
      }
   }
   doc.defaultView?.addEventListener('touchend', onTouchEnd, { capture: true })
   doc.addEventListener('click', (event) => {
      if (performance.now() - touchedAt > CLICK_AFTER_TOUCH && isText(event)) {
         tap(fromFrame(event.clientX))
      }
   })
   doc.addEventListener('wheel', (event) => pull.wheel(event), { passive: true })
   doc.addEventListener('keydown', onKey)
}

let shown = -1
let settledAt = 0
// foliate takes the first scrolling after a jump for its own and says nothing about it. Half a pixel more makes it look,
// at once: a smooth step would hold the page while the person scrolls on.
const lookAgain = useDebounceFn(() => {
   const renderer = view?.renderer
   if (renderer?.scrolled === true && Math.abs(renderer.start - settledAt) > MISS) {
      const isAnimated = renderer.hasAttribute('animated')
      renderer.removeAttribute('animated')
      void (renderer.start > 1 ? renderer.prev(0.5) : renderer.next(0.5))
      renderer.toggleAttribute('animated', isAnimated)
   }
}, LOOK_AFTER)

function onScroll(): void {
   const renderer = view!.renderer
   // Between two sections the numbers are of neither.
   if (renderer.scrolled && renderer.getContents()[0]?.index === shown) {
      emit('scroll', placeIn(renderer))
      void lookAgain()
   }
}

// Turning to the next chapter and a jump look the same to foliate.
let jumps = 0
async function jumpTo(go: () => Promise<unknown>): Promise<void> {
   jumps += 1
   try {
      await travel(go())
   } finally {
      jumps -= 1
   }
}

// The word that was looked for stays marked in its section.
let marked: Span | undefined
function mark(span: Span | undefined): void {
   marked = span
   const [content] = view?.renderer.getContents() ?? []
   // Older browsers show the page without the mark.
   const frameWindow = content?.doc?.defaultView
   if (!content?.doc || !frameWindow?.CSS.highlights) {
      return
   }
   frameWindow.CSS.highlights.delete('found')
   if (span !== undefined && span.section === content.index) {
      frameWindow.CSS.highlights.set('found', new frameWindow.Highlight(rangeOf(content.doc, span)))
   }
}

const placeTarget = (place: TextPlace): Target => ({ index: place.section, anchor: (doc) => letterAt(doc, place) })

function onRelocate({ cfi: at, fraction, section, tocItem, range }: Relocation): void {
   const place = view?.isFixedLayout ? { screen: 0, passed: 0, isStart: true, isEnd: true } : placeIn(view!.renderer)
   settledAt = view!.renderer.start
   shown = section.current
   emit('relocate', {
      ...place,
      cfi: at,
      fraction,
      href: tocItem?.href ?? undefined,
      section: section.current,
      isLayout: reason === 'anchor',
      isJump: jumps > 0,
      letters: range && !view?.isFixedLayout ? lettersOf(section.current, range) : undefined,
   })
   if (reason === 'scroll') {
      emit('turn')
   }
}

// findNote reads the note a link leads to, unless it leads to another place of the text.
async function findNote(link: Element, href: string): Promise<string[] | undefined> {
   const target = isNoteMark(link) ? view?.book.resolveHref(href) : undefined
   if (target === undefined || target === null || typeof target.anchor !== 'function') {
      return undefined
   }
   const doc = await view?.book.sections[target.index]?.createDocument?.()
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

async function open(host: HTMLElement): Promise<void> {
   view = document.createElement('foliate-view') as View
   view.classList.add('block', 'size-full')
   view.addEventListener('load', (event) => {
      onSection((event as CustomEvent<{ doc: Document }>).detail.doc)
      mark(marked)
   })
   view.addEventListener('link', (event) => {
      event.preventDefault()
      const { a, href } = (event as CustomEvent<{ a: Element; href: string }>).detail
      void openLink(a, href)
   })
   view.addEventListener('relocate', (event) => {
      onRelocate((event as CustomEvent<Relocation>).detail)
   })
   view.addEventListener('click', (event) => {
      tap(event.clientX)
   })
   // Over the text its own frame hears these; here they are for the space around it.
   view.addEventListener('wheel', (event) => pull.wheel(event), { passive: true })
   view.addEventListener('touchstart', ({ touches }) => pull.touchStart(touches), { passive: true })
   view.addEventListener('touchend', ({ changedTouches }) => pull.touchEnd(changedTouches[0]))
   host.append(view)
   await view.open(file)
   followAlign(view.book)
   // The view passes the place on without the reason, so this listener has to come first.
   view.renderer.addEventListener(
      'relocate',
      (event) => {
         reason = (event as CustomEvent<{ reason: string }>).detail.reason
      },
      { capture: true },
   )
   view.renderer.addEventListener('scroll', onScroll)
   pages = guessPages(view.book, view.isFixedLayout)
   emit('pages', pages)
   emit('toc', view.book.toc ?? [])
   if (!view.isFixedLayout) {
      view.renderer.toggleAttribute('animated', !matchMedia('(prefers-reduced-motion: reduce)').matches)
      skipUnread(view.renderer)
      dress(view.renderer)
      ruler = { renderer: document.createElement('foliate-paginator') as Paginator, book: await makeBook(file) }
      skipUnread(ruler.renderer)
      followAlign(ruler.book)
      ruler.renderer.classList.add('invisible', 'absolute', 'inset-0')
      // The view tells its sections their language, and without one no word is hyphenated: that makes other pages.
      const { lang, dir } = languageOf(view)
      ruler.renderer.addEventListener('load', (event) => {
         const { documentElement } = (event as CustomEvent<{ doc: Document }>).detail.doc
         documentElement.lang ||= lang
         documentElement.dir ||= dir
      })
      ruler.renderer.open(ruler.book)
      host.append(ruler.renderer)
   }
   if (start === null || typeof start === 'string') {
      await view.init({ lastLocation: start, showTextStart: true })
   } else {
      await view.renderer.goTo(placeTarget(start))
   }
   // The arrows of the keyboard scroll only what has the focus.
   if (!view.isFixedLayout && document.activeElement === document.body) {
      view.renderer.focusView()
   }
   countPages()
}

onMounted(async () => {
   try {
      if (frame.value) {
         await open(frame.value)
      }
   } catch (error) {
      console.error(error)
      emit('fail')
   }
})
const hasShown = (renderer: Paginator | undefined) => renderer !== undefined && renderer.getContents().length > 0
onBeforeUnmount(() => {
   counts++
   // What has shown nothing yet has nothing to destroy and fails.
   if (hasShown(view?.renderer)) {
      view?.close()
   }
   if (hasShown(ruler?.renderer)) {
      ruler?.renderer.destroy()
   }
   view = undefined
})

watch([() => look, width, height], applyLook, { deep: true })
useEventListener(window, 'keydown', onKey)

let sections: Promise<ReadSection[]> | undefined

defineExpose({
   goTo: async (target: string) => jumpTo(async () => view?.goTo(target)),
   goToPlace: async (place: TextPlace) => jumpTo(async () => view?.renderer.goTo(placeTarget(place))),
   goToWord: async (span: Span) => {
      mark(span)
      await jumpTo(async () => view?.renderer.goTo({ index: span.section, anchor: (doc) => rangeOf(doc, span) }))
   },
   unmark: () => mark(undefined),
   // The whole text, for the search. It is read once, when somebody looks for something.
   read: async () => {
      sections ??= view ? readSections(view.book, chaptersOf(view.book)) : Promise.resolve([])
      return sections
   },
   goToScreen: async (screen: number) => {
      if (view === undefined || pages === undefined) {
         return
      }
      const { renderer } = view
      const at = sectionAt(pages, screen)
      const last = (pages.sections[at.section] ?? 1) - 1
      await jumpTo(async () =>
         renderer.goTo({
            index: at.section,
            // The height of a chapter is known only when it is open.
            anchor: () => (renderer.scrolled ? (at.screen * renderer.size) / renderer.viewSize : at.screen / Math.max(1, last)),
         }),
      )
   },
   next: async () => view?.next(),
   prev: async () => view?.prev(),
})
</script>

<template>
   <div class="bg-page">
      <div ref="frame" class="relative size-full" />
   </div>
</template>
