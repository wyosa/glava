import type { Book } from 'foliate-js/view.js'
import { promiseTimeout } from '@vueuse/core'

// A section of a book that is scrolled, in a frame of its own. foliate does the same for a book cut into pages.

export interface FrameLook {
   // In pixels: the width of the text and the greatest height of a picture.
   column: number
   picture: number
   css: [before: string, after: string]
}

export interface SectionFrame {
   element: HTMLIFrameElement
   // Nothing comes when the file has lost this section, or when the frame is gone already.
   doc: Promise<Document | undefined>
   dress: (look: FrameLook) => void
   drop: () => void
}

// Without its font a section has another height, and everything after it another place. A slow network is not waited for.
const FONT_WITHIN = 600

function force(element: HTMLElement | SVGElement, styles: Record<string, string>): void {
   for (const [name, value] of Object.entries(styles)) {
      element.style.setProperty(name, value, 'important')
   }
}

// What a book says about the size of its page is about another page.
const free = {
   height: 'auto',
   'min-height': '0',
   'max-height': 'none',
   'box-sizing': 'border-box',
   'writing-mode': 'horizontal-tb',
}

function layOut(doc: Document, { column, picture: tallest }: FrameLook): void {
   force(doc.documentElement, {
      ...free,
      width: 'auto',
      margin: '0',
      padding: '0',
      columns: 'auto',
      'overflow-wrap': 'break-word',
   })
   force(doc.body, { ...free, 'max-width': `${column}px`, margin: '0 auto' })
   for (const picture of doc.body.querySelectorAll<HTMLElement | SVGElement>('img, svg, video')) {
      const { maxWidth } = doc.defaultView!.getComputedStyle(picture)
      force(picture, {
         'max-width': maxWidth === 'none' || maxWidth === '0px' ? '100%' : maxWidth,
         'max-height': `${tallest}px`,
         'object-fit': 'contain',
         'box-sizing': 'border-box',
      })
   }
}

export const heightOf = (doc: Document) => Math.ceil(doc.documentElement.getBoundingClientRect().height)

// watchHeight tells of the letters of a font and of pictures that have come later than the text. The observer is of the
// frame: Firefox does not let one of the page look inside.
export function watchHeight(doc: Document, onChange: () => void): void {
   new doc.defaultView!.ResizeObserver(onChange).observe(doc.documentElement)
}

// sectionFrames opens sections of one book. A section may stand in two frames, and foliate throws its files away at the
// first word, so they are counted here. It also loses what two sections share when they are opened at once: hence the queue.
// prepare sees a section before it is laid out.
export function sectionFrames({ sections }: Pick<Book, 'sections'>, prepare: (doc: Document) => void) {
   const used = new Map<number, { frames: number; address: Promise<unknown> }>()
   let queue: Promise<unknown> = Promise.resolve()

   async function enqueue(work: () => unknown): Promise<unknown> {
      const done = queue.then(work)
      queue = done.catch(() => undefined)
      return done
   }

   async function addressOf(index: number): Promise<unknown> {
      const use = used.get(index) ?? { frames: 0, address: enqueue(() => sections[index]?.load?.()) }
      use.frames += 1
      used.set(index, use)
      return use.address
   }

   function release(index: number): void {
      const use = used.get(index)
      if (use !== undefined) {
         use.frames -= 1
         if (use.frames === 0) {
            used.delete(index)
            void enqueue(() => sections[index]?.unload?.())
         }
      }
   }

   return function openSection(index: number, host: HTMLElement, look: FrameLook): SectionFrame {
      const element = document.createElement('iframe')
      element.className = 'absolute left-0 block w-full border-0'
      // Safari sends no events from a frame without scripts: https://bugs.webkit.org/show_bug.cgi?id=218086. The policy of
      // the page stops the scripts of the book.
      element.setAttribute('sandbox', 'allow-same-origin allow-scripts')
      element.setAttribute('scrolling', 'no')
      let now = look
      let styles: HTMLStyleElement[] = []
      let isDropped = false
      let finish = () => {}
      // A frame that is taken off the page never says that it has loaded.
      const loaded = new Promise<void>((resolve) => {
         finish = resolve
      })
      element.addEventListener('load', finish, { once: true })

      function dress(next: FrameLook): void {
         now = next
         const doc = element.contentDocument
         const [before, after] = styles
         if (doc && before && after) {
            before.textContent = next.css[0]
            after.textContent = next.css[1]
            layOut(doc, next)
         }
      }

      async function open(): Promise<Document | undefined> {
         const address = await addressOf(index).catch(console.error)
         if (typeof address !== 'string' || isDropped) {
            return undefined
         }
         element.src = address
         host.append(element)
         await loaded
         const doc = element.contentDocument
         if (isDropped || !doc?.body) {
            return undefined
         }
         styles = [doc.createElement('style'), doc.createElement('style')]
         const head = doc.head ?? doc.body
         head.prepend(styles[0]!)
         head.append(styles[1]!)
         prepare(doc)
         element.style.visibility = 'hidden'
         dress(now)
         // The browser asks for a font only when it lays the text out.
         heightOf(doc)
         await Promise.race([doc.fonts.ready, promiseTimeout(FONT_WITHIN)])
         element.style.visibility = ''
         return isDropped ? undefined : doc
      }

      return {
         element,
         doc: open(),
         dress,
         drop: () => {
            isDropped = true
            element.remove()
            finish()
            release(index)
         },
      }
   }
}
