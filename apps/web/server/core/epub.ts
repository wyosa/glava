import { dirname, join } from 'node:path/posix'
import { unzipSync } from 'fflate'

const CHARACTERS_ON_PAGE = 1800

const decoder = new TextDecoder()
const withoutTags = (xml: string) =>
   xml
      .replaceAll(/<[^>]*>/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim()
// The names books use for signs. Any other one becomes a space: left as it is, its letters would count as those of the text.
const SIGNS: Record<string, string> = {
   ...{ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”' },
   ...{ lsquo: '‘', rsquo: '’', mdash: '—', ndash: '–', hellip: '…', shy: '\u00AD' },
}
const withSigns = (text: string) =>
   text
      .replaceAll(/&#(?:x([\da-f]{1,5})|(\d{1,6}));/gi, (_, hex?: string, decimal?: string) =>
         String.fromCodePoint(hex === undefined ? Number(decimal) : Number.parseInt(hex, 16)),
      )
      .replaceAll(/&([a-z][a-z\d]*);/gi, (_, name: string) => SIGNS[name] ?? ' ')
      // A place where a word may be broken cuts it in two for everything that looks for words.
      .replaceAll('\u00AD', '')
const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}=(["'])(.*?)\\1`, 's'))?.[2]
// A name with a bare «%» is not encoded.
const fileName = (href: string) => {
   try {
      return decodeURIComponent(href)
   } catch {
      return href
   }
}

// textOf keeps what the reader shows of a page.
const textOf = (xml: string) =>
   withSigns(withoutTags(xml.replaceAll(/<!--[\s\S]*?-->|<(head|script|style)\b[\s\S]*?<\/\1>/g, ' ')))

// A line of the contents with the text it leads to, up to the next line. Depth tells «Часть 1» from the chapters inside.
export interface Section {
   title: string
   depth: number
   text: string
}

const LINK =
   /<(\/?)(?:\w+:)?(?:navPoint|ol)\b[^>]*>|<(?:\w+:)?navLabel\b[^>]*>([\s\S]*?)<\/(?:\w+:)?navLabel>\s*(<(?:\w+:)?content\s[^>]*>)|(<a\s[^>]*>)([\s\S]*?)<\/a>/g

// readLinks reads both kinds of contents: <navPoint> of EPUB 2 and nested lists of EPUB 3.
function readLinks(xml: string): { title: string; depth: number; href: string }[] {
   const list = xml.match(/<nav\s[^>]*type=["'][^"']*\btoc\b[\s\S]*?<\/nav>/)?.[0] ?? xml
   let depth = 0
   return [...list.matchAll(LINK)].flatMap(([, closing, label = '', content = '', anchor = '', name = '']) => {
      if (closing !== undefined) {
         depth += closing === '' ? 1 : -1
      }
      const title = withSigns(withoutTags(label + name))
      const href = attribute(content, 'src') ?? attribute(anchor, 'href')
      return title === '' || href === undefined ? [] : [{ title, depth, href }]
   })
}

interface Page {
   path: string
   xml: string
}

// readSections cuts the book, read page after page, at the places its contents lead to.
function readSections(pages: Page[], navigation: Page | undefined): Section[] {
   if (navigation === undefined) {
      return []
   }
   const starts = new Map<string, number>()
   let whole = ''
   for (const { path, xml } of pages) {
      starts.set(path, whole.length)
      whole += xml.replace(/<head\b[\s\S]*?<\/head>/, '')
   }
   const lines = readLinks(navigation.xml)
      .flatMap(({ title, depth, href }) => {
         const [file = '', anchor = ''] = href.split('#')
         const page = starts.get(join(dirname(navigation.path), fileName(file)))
         if (page === undefined) {
            return []
         }
         const target = whole.slice(page).search(new RegExp(`<[^>]*\\sid=["']${RegExp.escape(anchor)}["']`))
         return [{ title, depth, start: page + Math.max(0, target) }]
      })
      .sort((a, b) => a.start - b.start)
   return lines.map(({ title, depth, start }, i) => ({
      title,
      depth,
      text: withSigns(withoutTags(whole.slice(start, lines[i + 1]?.start))),
   }))
}

// What no text and no contents of a book are.
const OTHER = /\.(?:jpe?g|png|gif|webp|avif|svg|bmp|tiff?|[ot]tf|woff2?|css|js|mp3|m4a|mp4|ogg)$/i
// The longest novel is a hundredth of this, and a broken or a hostile file may unpack into more than there is memory.
const MOST = 200 * 1024 * 1024

function unpack(book: Uint8Array, isWanted: (name: string) => boolean) {
   let size = 0
   return unzipSync(book, {
      filter: ({ name, originalSize }) => {
         const isTaken = isWanted(name)
         size += isTaken ? originalSize : 0
         if (size > MOST) {
            throw new Error('The book is too big to read')
         }
         return isTaken
      },
   })
}

// readEpub takes from the book what its card and its audio need: the metadata, the cover, the contents and the size.
export async function readEpub(path: string) {
   const book = await Bun.file(path).bytes()
   const entries = unpack(book, (name) => !OTHER.test(name))
   const read = (name: string) => decoder.decode(entries[name] ?? new Uint8Array())

   const packagePath = attribute(read('META-INF/container.xml').match(/<(?:\w+:)?rootfile\b[^>]*>/)?.[0] ?? '', 'full-path') ?? ''
   const xml = read(packagePath)
   const metadata = Object.fromEntries(
      ['title', 'creator', 'description', 'language', 'date', 'subject', 'contributor'].map((name) => [
         name,
         [...xml.matchAll(new RegExp(`<dc:${name}\\b[^>]*>([\\s\\S]*?)</dc:${name}>`, 'g'))].map(([, text = '']) =>
            withoutTags(text),
         ),
      ]),
   )

   const items = (xml.match(/<(?:\w+:)?item\s[^>]*>/g) ?? []).map((tag) => ({
      id: attribute(tag, 'id'),
      type: attribute(tag, 'media-type') ?? '',
      properties: attribute(tag, 'properties') ?? '',
      path: join(dirname(packagePath), fileName(attribute(tag, 'href') ?? '')),
   }))
   const coverId = attribute(xml.match(/<meta\s[^>]*name=["']cover["'][^>]*>/)?.[0] ?? '', 'content')
   const cover = items.find(
      ({ id, properties }) => properties.includes('cover-image') || (coverId !== undefined && id === coverId),
   )
   const navigation = items.find(({ type, properties }) => properties.includes('nav') || type === 'application/x-dtbncx+xml')
   const pages = items.filter(({ type }) => type === 'application/xhtml+xml')
   // In the order of the reader, which numbers everything the spine names, pictures too.
   const spine = (xml.match(/<(?:\w+:)?itemref\s[^>]*>/g) ?? []).flatMap((tag) =>
      items.filter(({ id }) => id === attribute(tag, 'idref')).slice(0, 1),
   )
   const characters = pages.reduce((sum, page) => sum + withoutTags(read(page.path)).length, 0)

   return {
      metadata,
      cover: cover && unpack(book, (name) => name === cover.path)[cover.path],
      contents: readSections(
         spine.filter((item) => pages.includes(item)).map((page) => ({ path: page.path, xml: read(page.path) })),
         navigation && { path: navigation.path, xml: read(navigation.path) },
      ),
      texts: spine.map((item) => (pages.includes(item) ? textOf(read(item.path)) : '')),
      pages: Math.ceil(characters / CHARACTERS_ON_PAGE),
   }
}
