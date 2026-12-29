import type { Book, Target } from 'foliate-js/view.js'
import type { LetterSpan, TextPlace } from '#shared/links'
import type { ReadSection, Span } from '~/lib/bookSearch'
import { toPlain } from '~/lib/bookSearch'

const lettersIn = (text: string) => text.replaceAll(/\P{L}+/gu, '').length
const totals = new WeakMap<Document, number>()

function totalOf(doc: Document): number {
   const total = totals.get(doc) ?? lettersIn(doc.body.textContent)
   totals.set(doc, total)
   return total
}

function lettersBefore(doc: Document, node: Node, offset: number): number {
   const before = doc.createRange()
   before.setStart(doc.body, 0)
   before.setEnd(node, offset)
   return lettersIn(before.toString())
}

export function lettersOf(section: number, range: Range): LetterSpan {
   const doc = range.startContainer.ownerDocument ?? (range.startContainer as Document)
   const total = Math.max(1, totalOf(doc))
   const from = lettersBefore(doc, range.startContainer, range.startOffset)
   return { section, from: from / total, to: lettersBefore(doc, range.endContainer, range.endOffset) / total }
}

function* textNodes(doc: Document): Generator<CharacterData> {
   const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION)
   while (walker.nextNode()) {
      yield walker.currentNode as CharacterData
   }
}

// letterAt finds a letter by the share of those before it. A section without letters is a picture: its beginning will do.
export function letterAt(doc: Document, { at }: Pick<TextPlace, 'at'>): Range | number {
   const total = totalOf(doc)
   let rest = Math.min(total - 1, Math.round(at * total))
   for (const node of textNodes(doc)) {
      const letters = lettersIn(node.data)
      if (rest < letters) {
         const letter = [...node.data.matchAll(/\p{L}/gu)][rest]
         const range = doc.createRange()
         range.setStart(node, letter?.index ?? 0)
         range.setEnd(node, (letter?.index ?? 0) + (letter?.[0].length ?? 0))
         return range
      }
      rest -= letters
   }
   return 0
}

export function rangeOf(doc: Document, { from, to }: Pick<Span, 'from' | 'to'>): Range {
   const range = doc.createRange()
   range.selectNodeContents(doc.body)
   let passed = 0
   for (const node of textNodes(doc)) {
      const end = passed + node.length
      if (from >= passed && from < end) {
         range.setStart(node, from - passed)
      }
      if (to > passed && to <= end) {
         range.setEnd(node, to - passed)
         break
      }
      passed = end
   }
   return range
}

const toLine = (text: string | null) => (text ?? '').replaceAll(/\s+/g, ' ').trim()

// The marks of notes: «[12]», «*», «iv».
const MARK = /^[[({]?\s*(?:\d{1,4}|[*†‡]{1,3}|[ivxlc]{1,6}|\p{L})\s*[\])}.]?$/iu
const INLINE = 'a, span, sup, sub, em, strong, i, b, small, big'
const HEADINGS = 'h1, h2, h3, h4, h5, h6, dt'
const BLOCKS = `p, li, dd, blockquote, ${HEADINGS}`
// «↩», «[3]», «↩ вернуться к тексту».
const WAY_BACK = /^(?:[↑↩↵←⏎].*|[\s[\](){}*^↑↩↵←⏎\d.]*)$/
// Longer than this it is a chapter with a number, not a note.
const LONGEST_NOTE = 3000

const typesOf = (element: Element) =>
   `${element.getAttributeNS('http://www.idpf.org/2007/ops', 'type') ?? ''} ${element.getAttribute('role') ?? ''}`

export function isNoteMark(link: Element): boolean {
   return /noteref|biblioref|glossref/.test(typesOf(link)) || MARK.test(toLine(link.textContent))
}

function linesOf(block: Element): string[] {
   const copy = block.cloneNode(true) as Element
   // The way back to the text: the sheet with the note has its own.
   copy.querySelectorAll('a[href]').forEach((link) => {
      if (/backlink/.test(typesOf(link)) || WAY_BACK.test(toLine(link.textContent))) {
         link.remove()
      }
   })
   const parts = [...copy.querySelectorAll(BLOCKS)].filter((part) => part.querySelector(BLOCKS) === null)
   return (parts.length > 0 ? parts : [copy]).map((part) => toLine(part.textContent)).filter((line) => line !== '')
}

// linesAfter reads what belongs to a place that is only the number of a note: its words come next, up to another number.
function linesAfter(block: Element): string[] {
   const isNumber = (element: Element) => linesOf(element).every((line) => MARK.test(line))
   const lines: string[] = []
   let next = isNumber(block) ? block.nextElementSibling : null
   while (next !== null && !(lines.length > 0 && (next.matches(HEADINGS) || isNumber(next)))) {
      lines.push(...linesOf(next))
      next = next.nextElementSibling
   }
   return lines
}

// noteAt reads the note a mark leads to. It answers with nothing when that is a place in the text: a mark in the note leads
// back to the text, and «1» in the contents leads to a chapter.
export function noteAt(target: Element): string[] | undefined {
   let block = target
   while (block.matches(INLINE) && block.parentElement !== null) {
      block = block.parentElement
   }
   const isInside = !toLine(block.textContent).startsWith(toLine(target.textContent))
   if (block === target.ownerDocument.body || isInside) {
      return undefined
   }
   const note = [...linesOf(block), ...linesAfter(block)].filter((line) => !MARK.test(line))
   const length = note.join('').length
   return length > 0 && length <= LONGEST_NOTE ? note : undefined
}

// readSections reads the text of the whole book, which takes a moment, and after that a search takes none.
export async function readSections(book: Book, chapters: { title: string; target: Target }[]): Promise<ReadSection[]> {
   const read: ReadSection[] = []
   let title = ''
   for (const [section, { createDocument }] of book.sections.entries()) {
      const doc = await createDocument?.()
      const text = doc?.body?.textContent ?? ''
      const own = chapters
         .filter(({ target }) => target.index === section)
         .map(({ title: name, target }) => {
            const element = typeof target.anchor === 'function' && doc ? target.anchor(doc) : undefined
            return { title: name, at: element instanceof Element ? offsetOf(element) : 0 }
         })
      read.push({ section, text, plain: toPlain(text), chapters: [{ title, at: -1 }, ...own] })
      title = own.at(-1)?.title ?? title
   }
   return read
}

function offsetOf(element: Element): number {
   const before = element.ownerDocument.createRange()
   before.setStart(element.ownerDocument.body, 0)
   before.setEndBefore(element)
   return before.toString().length
}
