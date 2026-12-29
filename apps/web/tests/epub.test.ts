import { expect, test } from 'bun:test'
import { join } from 'node:path'
import process from 'node:process'
import { zipSync } from 'fflate'
import { readEpub } from '../server/core/epub'

const text = (value: string) => new TextEncoder().encode(value)

// epubOf makes a book of one page, whose name in the package is href and in the file is path.
async function epubOf(page: string, href = 'c.xhtml', path = href) {
   const file = join(process.env.DATA_DIR ?? '', `${Bun.randomUUIDv7()}.epub`)
   const item = `<item id="c" href="${href}" media-type="application/xhtml+xml"/>`
   const nav = '<item id="n" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
   const parts = {
      'META-INF/container.xml': text('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
      'book.opf': text(`<package><manifest>${item}${nav}</manifest><spine><itemref idref="c"/></spine></package>`),
      'nav.xhtml': text(`<nav epub:type="toc"><ol><li><a href="${href}">Начало</a></li></ol></nav>`),
      [path]: text(`<html><body>${page}</body></html>`),
   }
   await Bun.write(file, zipSync(parts))
   return readEpub(file)
}

test('words stay whole where a line may break them, and names of signs are not letters', async () => {
   const { texts } = await epubOf('<p>Триум\u00ADфаль&shy;ная&nbsp;арка&#173; &mdash; роман&hellip; &unknown;</p>')
   expect(texts.map((one) => one.trim())).toEqual(['Триумфальная арка — роман…'])
})

test('a page is found by its name, whatever signs there are in it', async () => {
   for (const [href, path] of [
      ["L'amour.xhtml", "L'amour.xhtml"],
      ['100%.xhtml', '100%.xhtml'],
      ['%D0%B3%D0%BB%D0%B0%D0%B2%D0%B0.xhtml', 'глава.xhtml'],
   ] as const) {
      const { texts, contents, pages } = await epubOf('<p>Слово</p>', href, path)
      expect(texts).toEqual(['Слово'])
      expect(contents).toMatchObject([{ title: 'Начало', text: 'Слово' }])
      expect(pages).toBe(1)
   }
})
