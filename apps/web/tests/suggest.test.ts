import { expect, test } from 'bun:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { zipSync } from 'fflate'
import { db } from '../server/core/db'
import { files } from '../server/core/schema'
import { changeSettings } from '../server/core/settings'
import { register, send } from './client'
import { playModel } from './model'

let asked = ''
let told = ''
let answer: unknown

const container = `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>`
const book = `<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>СОЛЯРИС (полная версия)</dc:title><dc:creator>Лем С.</dc:creator></metadata>
<manifest><item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`
const pixel = Uint8Array.fromBase64(
   'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
)

playModel((material, instructions) => {
   asked = material
   told = instructions
   return answer
})

const empty = {
   description: '',
   cover: null,
   age: null,
   year: null,
   language: null,
   series: null,
   seriesNumber: null,
   authors: [],
   genres: [],
}

test('the model fills in the form from the file, and the book itself stays as it was', async () => {
   const { cookie } = await register('suggest editor', 'editor')
   const made = await send('POST', '/books', { cookie, body: { title: 'solaris', ...empty } })
   const { id } = (await made.json()) as { id: string }
   const suggest = async () => send('POST', `/editor/books/${id}/suggest`, { cookie, body: { title: 'solaris', authors: [] } })
   expect((await suggest()).status).toBe(409)

   const text = (value: string) => new TextEncoder().encode(value)
   const page = text(`<html><body><p>${'Слово '.repeat(1000)}</p></body></html>`)
   const epub = zipSync({
      'META-INF/container.xml': text(container),
      'book.opf': text(book),
      'cover.png': pixel,
      'c1.xhtml': page,
   })
   const folder = join(process.env.DATA_DIR ?? '', 'books')
   mkdirSync(folder, { recursive: true })
   writeFileSync(join(folder, 'solaris.epub'), epub)
   db.insert(files)
      .values({ id: 'solaris', bookId: id, type: 'epub', path: 'solaris.epub', name: 'lem.epub', size: epub.length })
      .run()

   answer = {
      ...empty,
      title: 'Солярис',
      description: 'Кельвин — психолог; он летит на станцию. Её строили в 1950—1960 годах.',
      authors: [{ name: 'Станислав Лем', role: 'author' }],
      genres: ['Фантастика'],
      year: 1961,
      age: 12,
      language: 'ru',
   }
   const suggestion = (await (await suggest()).json()) as { title: string; description: string; cover: string }
   expect(asked).toContain('СОЛЯРИС (полная версия)')
   expect(suggestion).toMatchObject({ title: 'Солярис', year: 1961, authors: [{ name: 'Станислав Лем', role: 'author' }] })
   expect(suggestion.description).toBe('Кельвин, психолог. Он летит на станцию. Её строили в 1950-1960 годах.')
   expect((await send('GET', suggestion.cover.replace('/api', ''))).headers.get('content-type')).toBe('image/png')
   expect(await (await send('GET', `/books/${id}`, { cookie })).json()).toMatchObject({ title: 'solaris', cover: null })

   // A text this server cannot read still has a name, and the recording has tags.
   writeFileSync(join(folder, 'solaris.epub'), 'not a book')
   expect(await (await suggest()).json()).toMatchObject({ title: 'Солярис', cover: null })
   expect(asked).toContain('lem.epub')

   answer = { title: 'Ответ не по форме' }
   expect((await suggest()).status).toBe(502)
})

test('without files the title and the author typed in the form are enough', async () => {
   const { cookie } = await register('suggest by name', 'editor')
   const made = await send('POST', '/books', { cookie, body: { title: 'Без имени', ...empty } })
   const { id } = (await made.json()) as { id: string }
   const suggest = async (title: string, authors: { name: string; role: string }[]) =>
      send('POST', `/editor/books/${id}/suggest`, { cookie, body: { title, authors } })
   const lem = { name: 'Лем', role: 'author' }

   asked = ''
   expect((await suggest('Солярис', [])).status).toBe(409)
   expect((await suggest(' ', [lem])).status).toBe(409)
   expect((await suggest('Солярис', [{ name: ' ', role: 'author' }])).status).toBe(409)
   expect((await suggest('Солярис', [{ name: 'Дмитрий Брускин', role: 'translator' }])).status).toBe(409)
   expect(asked).toBe('')

   // The names stay as they are typed, whatever the model makes of them.
   answer = { ...empty, title: 'Solaris', authors: [{ name: 'Станислав Лем', role: 'author' }], year: 1961 }
   const suggestion = await suggest('Солярис', [lem, { name: '', role: 'author' }])
   expect(await suggestion.json()).toMatchObject({ title: '', authors: [], year: 1961, cover: null })
   expect(JSON.parse(asked)).toMatchObject({ card: { title: 'Солярис', authors: [lem] }, files: [] })

   answer = { ...empty, title: 'Солярис', description: '...', language: 'ru' }
   expect((await suggest('Солярис', [lem])).status).toBe(404)
})

test('the card is written in the language of the app, and in Russian for an app that does not name it', async () => {
   const { cookie } = await register('suggest in English', 'editor')
   const made = await send('POST', '/books', { cookie, body: { title: 'Solaris', ...empty } })
   const { id } = (await made.json()) as { id: string }
   const suggest = async (locale?: string) =>
      send('POST', `/editor/books/${id}/suggest`, {
         cookie,
         body: { title: 'Solaris', authors: [{ name: 'Lem', role: 'author' }], locale },
      })
   answer = { ...empty, title: 'Solaris', year: 1961 }

   expect((await suggest('en')).status).toBe(200)
   expect(told).toContain('Write in English')
   expect((await suggest()).status).toBe(200)
   expect(told).toContain('Write in Russian')
   expect((await suggest('xx')).status).toBe(400)
})

test('the language an admin has set for the cards goes before the one of the app', async () => {
   const admin = await register('librarian', 'admin')
   const { cookie } = await register('suggest in the set language', 'editor')
   const made = await send('POST', '/books', { cookie, body: { title: 'Solaris', ...empty } })
   const { id } = (await made.json()) as { id: string }
   const languageFor = async (locale: string) => {
      const body = { title: 'Solaris', authors: [{ name: 'Lem', role: 'author' }], locale }
      expect((await send('POST', `/editor/books/${id}/suggest`, { cookie, body })).status).toBe(200)
      return /Write in (\w+)/.exec(told)?.[1]
   }
   const set = async (cardLocale: unknown) =>
      (await send('PATCH', '/assistant', { cookie: admin.cookie, body: { cardLocale } })).status
   const current = async () => (await send('GET', '/assistant', { cookie: admin.cookie })).json()
   answer = { ...empty, title: 'Solaris', year: 1961 }

   expect(await current()).toEqual({ cardLocale: null })
   expect(await set('ru')).toBe(200)
   expect(await current()).toEqual({ cardLocale: 'ru' })
   expect(await languageFor('en')).toBe('Russian')
   // The settings share one row: a change of the registration leaves the language alone.
   changeSettings({ needsApproval: false })
   expect(await set('xx')).toBe(400)
   expect(await languageFor('en')).toBe('Russian')
   expect(await set('en')).toBe(200)
   expect(await languageFor('ru')).toBe('English')
   expect(await set(null)).toBe(200)
   expect(await languageFor('en')).toBe('English')
   expect(await languageFor('ru')).toBe('Russian')
})

test('only an admin sets the language of the cards', async () => {
   const people = [await register('card editor', 'editor'), await register('card reader', 'user'), { cookie: '' }]
   for (const { cookie } of people) {
      const status = cookie === '' ? 401 : 403
      expect((await send('GET', '/assistant', { cookie })).status).toBe(status)
      expect((await send('PATCH', '/assistant', { cookie, body: { cardLocale: 'en' } })).status).toBe(status)
   }
})
