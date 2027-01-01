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

const isPicture = (element: Element) => /^(?:img|svg|video)$/i.test(element.localName)

// seenIn finds the words between two heights of a section, which are counted from its top. Where there are none it answers
// with the picture that stands there, or with the beginning of the section.
export function seenIn(doc: Document, top: number, bottom: number): Range {
   const range = doc.createRange()
   range.setStart(doc.body, 0)
   range.collapse(true)
   const boxOf = (node: Node, from: number, to: number) => {
      const part = doc.createRange()
      part.setStart(node, from)
      part.setEnd(node, to)
      return part.getBoundingClientRect()
   }
   const isSeen = (box: DOMRect) => box.bottom > top && box.top < bottom
   const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
         const text = node as Text
         return text.data.trim() !== '' && isSeen(boxOf(text, 0, text.length)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
      }
      const box = (node as Element).getBoundingClientRect()
      // An element without a height may still hold others that have it.
      if (box.height > 0 && !isSeen(box)) {
         return NodeFilter.FILTER_REJECT
      }
      return isPicture(node as Element) && box.height > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
   })
   const nodes: Node[] = []
   while (walker.nextNode()) {
      nodes.push(walker.currentNode)
   }
   const [first, last] = [nodes[0], nodes.at(-1)]
   if (first === undefined || last === undefined) {
      return range
   }
   if (first.nodeType === Node.TEXT_NODE) {
      const { length } = first as Text
      range.setStart(
         first,
         firstWhere(length, (end) => boxOf(first, 0, end + 1).bottom > top),
      )
   } else {
      range.setStartBefore(first)
   }
   if (last.nodeType === Node.TEXT_NODE) {
      const { length } = last as Text
      range.setEnd(
         last,
         firstWhere(length, (start) => boxOf(last, start, length).top >= bottom),
      )
   } else {
      range.setEndAfter(last)
   }
   return range
}

// firstWhere halves the way to the first number that fits, when all the numbers after it fit as well.
function firstWhere(end: number, fits: (n: number) => boolean): number {
   let [from, to] = [0, end]
   while (from < to) {
      const middle = Math.floor((from + to) / 2)
      if (fits(middle)) {
         to = middle
      } else {
         from = middle + 1
      }
   }
   return from
}

// topOf tells how far a place is from the top of its section. A place between two letters has no size, so the letter after
// it, or what it stands in, answers for it.
export function topOf(at: Range | Element): number | undefined {
   const sized = (rects: DOMRectList) => [...rects].find(({ width, height }) => width > 0 && height > 0)?.top
   if (!('startContainer' in at)) {
      return sized(at.getClientRects()) ?? at.getBoundingClientRect().top
   }
   const { startContainer: node, startOffset: offset } = at
   if (node.nodeType !== Node.TEXT_NODE) {
      const child = node.childNodes[offset] ?? node
      const owner = child.nodeType === Node.ELEMENT_NODE ? (child as Element) : child.parentElement
      return sized(at.getClientRects()) ?? owner?.getBoundingClientRect().top
   }
   const rest = node.ownerDocument!.createRange()
   rest.setStart(node, offset)
   rest.setEnd(node, (node as Text).length)
   return sized(rest.getClientRects()) ?? sized(at.getClientRects()) ?? node.parentElement?.getBoundingClientRect().top
}

// letterUnder finds the letter at a height of a section, the first one of its line.
export function letterUnder(doc: Document, y: number): Range | undefined {
   const { left } = doc.body.getBoundingClientRect()
   const range = doc.createRange()
   // Safari has learned the newer of the two only lately.
   if ('caretPositionFromPoint' in doc) {
      const found = doc.caretPositionFromPoint(left + 1, y)
      if (found !== null) {
         range.setStart(found.offsetNode, found.offset)
      }
      return found === null ? undefined : range
   }
   return (
      (doc as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }).caretRangeFromPoint?.(left + 1, y) ??
      undefined
   )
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
