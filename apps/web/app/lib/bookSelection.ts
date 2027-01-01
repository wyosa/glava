import type { LetterSpan } from '#shared/links'
import type { Span } from '~/lib/bookSearch'
import { lettersOf } from '~/lib/bookText'

// Words of a book a person has selected: what they are, and where they stand for the server and for the page.
export interface Picked {
   text: string
   letters: LetterSpan
   span: Span
}

export interface Box {
   left: number
   top: number
   right: number
   bottom: number
}

// A finger that moves an end of the selection is not seen by the page, so the selection is taken when it holds still.
const SETTLED = 300

export const isSelected = (doc: Document) => doc.getSelection()?.isCollapsed === false

export function deselect(doc: Document): void {
   if (isSelected(doc)) {
      doc.getSelection()?.removeAllRanges()
   }
}

// watchSelection tells of a selection that is made, and at once of one that is changing or gone.
export function watchSelection(doc: Document, onChange: (range: Range | undefined) => void): void {
   let isPressed = false
   let settling: ReturnType<typeof setTimeout> | undefined
   const tell = () => {
      if (!isPressed && isSelected(doc)) {
         onChange(doc.getSelection()?.getRangeAt(0))
      }
   }
   const tellAfter = (delay: number) => {
      clearTimeout(settling)
      settling = setTimeout(tell, delay)
   }
   doc.addEventListener('pointerdown', ({ pointerType }) => {
      isPressed = pointerType === 'mouse'
   })
   for (const type of ['pointerup', 'pointercancel']) {
      doc.addEventListener(type, () => {
         if (isPressed) {
            isPressed = false
            tellAfter(0)
         }
      })
   }
   doc.addEventListener('selectionchange', () => {
      onChange(undefined)
      tellAfter(SETTLED)
   })
}

// pickedIn reads a selection. One without a letter or a digit has nothing to ask about.
export function pickedIn(section: number, range: Range): Picked | undefined {
   const { body, defaultView } = range.startContainer.ownerDocument!
   // The selection puts a space between two paragraphs, and the range does not.
   const words = defaultView?.getSelection()?.toString() ?? range.toString()
   const text = words.replaceAll('\u00AD', '').replaceAll(/\s+/g, ' ').trim()
   if (!/[\p{L}\d]/u.test(text)) {
      return undefined
   }
   const before = range.cloneRange()
   before.setStart(body, 0)
   before.setEnd(range.startContainer, range.startOffset)
   const from = before.toString().length
   return { text, letters: lettersOf(section, range), span: { section, from, to: from + range.toString().length } }
}

// boxOf is where the words stand on the page, as far as they are inside of the screen. Of words on two pages side by side it
// takes the last page: a box around both would hang between them.
export function boxOf(range: Range, screen: Box, columns: number): Box | undefined {
   const frame = range.startContainer.ownerDocument?.defaultView?.frameElement?.getBoundingClientRect()
   if (frame === undefined) {
      return undefined
   }
   const boxes = [...range.getClientRects()]
      .map(({ left, top, right, bottom }) => ({
         left: left + frame.left,
         top: top + frame.top,
         right: right + frame.left,
         bottom: bottom + frame.top,
      }))
      .filter(
         (box) =>
            box.right > box.left &&
            box.right > screen.left &&
            box.left < screen.right &&
            box.bottom > screen.top &&
            box.top < screen.bottom,
      )
   const columnOf = ({ left, right }: Box) =>
      Math.floor((((left + right) / 2 - screen.left) / (screen.right - screen.left)) * columns)
   const last = boxes.at(-1)
   const near = last === undefined ? [] : boxes.filter((box) => columnOf(box) === columnOf(last))
   return last === undefined
      ? undefined
      : {
           left: Math.min(...near.map(({ left }) => left)),
           top: Math.max(screen.top, Math.min(...near.map(({ top }) => top))),
           right: Math.max(...near.map(({ right }) => right)),
           bottom: Math.min(screen.bottom, Math.max(...near.map(({ bottom }) => bottom))),
        }
}
