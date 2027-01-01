import type { Card } from '../server/features/catalog/cards'
import { beforeAll, describe, expect, test } from 'bun:test'
import { Buffer } from 'node:buffer'
import { readdirSync, utimesSync, writeFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import { zipSync } from 'fflate'
import { db } from '../server/core/db'
import { progress } from '../server/core/schema'
import { storage } from '../server/core/storage'
import { removeUpload } from '../server/features/files/uploads'
import { addBook, emptyBook, register, send, written } from './client'

const json = async (response: Response) => (await response.json()) as never
const base64 = (text: string) => Buffer.from(text).toString('base64')

const input = (title: string, author: string, genres: string[] = []) => ({
   ...emptyBook,
   title,
   authors: written(author),
   genres,
})

let editor: { cookie: string }
let reader: { cookie: string; id: string }

const addBy = async (title: string, author: string, genres?: string[]) => addBook(editor.cookie, input(title, author, genres))

// upload sends the file in two parts, as after a lost connection.
async function upload(cookie: string, bookId: string, name: string, bytes: Uint8Array<ArrayBuffer>): Promise<number> {
   const tus = { cookie, 'tus-resumable': '1.0.0' }
   const url = `${process.env.APP_URL}/api/uploads`
   const metadata = `bookId ${base64(bookId)},name ${base64(name)}`
   const start = await fetch(url, {
      method: 'POST',
      headers: { ...tus, 'upload-length': String(bytes.length), 'upload-metadata': metadata },
   })
   if (start.status !== 201) {
      return start.status
   }
   const part = new URL(start.headers.get('location') ?? '', url)
   const half = Math.floor(bytes.length / 2)
   for (const [offset, body] of [
      [0, bytes.slice(0, half)],
      [half, bytes.slice(half)],
   ] as const) {
      const headers = { ...tus, 'upload-offset': String(offset), 'content-type': 'application/offset+octet-stream' }
      const { status } = await fetch(part, { method: 'PATCH', headers, body })
      if (status !== 204) {
         return status
      }
   }
   return 204
}

// epubOf makes a book of one chapter with so many characters.
function epubOf(characters: number): Uint8Array<ArrayBuffer> {
   const text = (value: string) => new TextEncoder().encode(value)
   return zipSync({
      'META-INF/container.xml': text('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
      'book.opf': text(
         '<package><manifest><item id="c" href="c.xhtml" media-type="application/xhtml+xml"/></manifest></package>',
      ),
      'c.xhtml': text(`<html><body><p>${'а'.repeat(characters)}</p></body></html>`),
   }) as Uint8Array<ArrayBuffer>
}

async function tone(seconds: number): Promise<Uint8Array<ArrayBuffer>> {
   const audio = Bun.$`ffmpeg -v error -f lavfi -i sine=440:d=${seconds} -b:a 64k -f mp3 pipe:1`
   return new Uint8Array(await audio.arrayBuffer())
}

beforeAll(async () => {
   editor = await register('book editor', 'editor')
   reader = await register('book reader', 'user')
})

describe('search', () => {
   test('finds by the start of a word in the title and the author, with «е» for «ё»', async () => {
      const id = await addBy('Чёрный обелиск', 'Эрих Мария Ремарк')
      await addBy('Зелёная миля', 'Стивен Кинг')

      for (const query of ['черный', 'ЧЁРН', 'ремарк обел', 'рем']) {
         const found: Card[] = await json(
            await send('GET', `/books?search=${encodeURIComponent(query)}`, { cookie: reader.cookie }),
         )
         expect(found.map((card) => card.id)).toEqual([id])
      }
      for (const query of ['', '"', 'обел" OR "мил', 'кафка']) {
         const response = await send('GET', `/books?search=${encodeURIComponent(query)}`, { cookie: reader.cookie })
         expect(await json(response)).toEqual([] as never)
      }
   })

   test('keeps a year before our era', async () => {
      const body = { ...input('Антигона', 'Софокл'), year: -442 }
      const id = await addBook(editor.cookie, body)
      expect(await json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))).toMatchObject({ year: -442 })
   })

   test('keeps the century of a work without a year, and never both', async () => {
      const { century: _, ...older } = input('Одиссея', 'Гомер')
      const id = await addBook(editor.cookie, { ...older, century: -8 })
      const read = async () => json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const save = async (body: object) => (await send('PUT', `/books/${id}`, { cookie: editor.cookie, body })).status
      expect(await read()).toMatchObject({ year: null, century: -8 })

      // An older form knows nothing of centuries.
      expect(await save(older)).toBe(200)
      expect(await read()).toMatchObject({ year: null, century: -8 })
      expect(await save({ ...older, year: -750 })).toBe(200)
      expect(await read()).toMatchObject({ year: -750, century: null })
      expect(await save({ ...older, year: 1900, century: 20 })).toBe(200)
      expect(await read()).toMatchObject({ year: 1900, century: null })
      expect(await save({ ...older, century: -800 })).toBe(400)
   })

   test('puts a century among the years in a series without numbers', async () => {
      const add = async (title: string, dates: object) =>
         addBook(editor.cookie, { ...input(title, 'Разные'), series: 'Античность', ...dates })
      const novel = await add('Роман', { year: 160 })
      const late = await add('Поздняя', { century: 2 })
      const tragedy = await add('Трагедия', { year: -442 })
      const epic = await add('Эпос', { century: -8 })
      const older = await add('Старше', { year: -760 })
      const { inSeries }: { inSeries: Card[] } = await json(await send('GET', `/books/${epic}`, { cookie: reader.cookie }))
      expect(inSeries.map(({ id }) => id)).toEqual([older, epic, tragedy, late, novel])
   })

   test('tells the year, the pages, the formats and the length of what it found', async () => {
      const body = { ...input('Игра в бисер', 'Герман Гессе'), year: 1943 }
      const id = await addBook(editor.cookie, body)
      const find = async (): Promise<Card | undefined> => {
         const cards: Card[] = await json(await send('GET', '/books?search=бисер', { cookie: reader.cookie }))
         return cards[0]
      }
      expect(await find()).toMatchObject({ year: 1943, pages: null, hasText: false, hasAudio: false, durationMs: 0 })

      await upload(editor.cookie, id, '1.mp3', await tone(2))
      await upload(editor.cookie, id, '2.mp3', await tone(3))
      const found = await find()
      expect(found).toMatchObject({ pages: null, hasText: false, hasAudio: true })
      expect(found?.durationMs).toBeWithin(4900, 5300)

      await upload(editor.cookie, id, 'book.epub', epubOf(1800 * 3))
      expect(await find()).toMatchObject({ pages: 3, hasText: true, hasAudio: true })
   })

   test('follows a renamed author', async () => {
      const id = await addBy('Письма', 'Опечатка')
      const book: { authors: { id: string }[] } = await json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const body = { name: 'Франц Кафка', photo: null, bio: '' }
      await send('PUT', `/authors/${book.authors[0]?.id}`, { cookie: editor.cookie, body })
      const found: Card[] = await json(await send('GET', '/books?search=кафка', { cookie: reader.cookie }))
      expect(found.map((card) => card.id)).toEqual([id])
   })

   test('finds the books of a series by its name, in their order, and follows the name', async () => {
      const add = async (title: string, seriesNumber: number) =>
         addBook(editor.cookie, { ...input(title, 'Терри Пратчетт'), series: 'Плоский мир: Чёрные ведьмы', seriesNumber })
      const find = async (query: string): Promise<string[]> => {
         const cards: Card[] = await json(
            await send('GET', `/books?search=${encodeURIComponent(query)}`, { cookie: reader.cookie }),
         )
         return cards.map(({ title }) => title)
      }
      // The shorter title fits better by itself, but the number decides.
      await add('Вещие сестрички', 2)
      await add('Творцы заклинаний и ещё несколько слов', 1)
      const titles = ['Творцы заклинаний и ещё несколько слов', 'Вещие сестрички']
      expect(await find('плоский мир')).toEqual(titles)
      expect(await find('ЧЕРНЫЕ ведьм')).toEqual(titles)
      expect(await find('пратчетт плоск сестр')).toEqual(['Вещие сестрички'])

      const all: { id: string; name: string }[] = await json(await send('GET', '/series', { cookie: editor.cookie }))
      const series = all.find(({ name }) => name.startsWith('Плоский'))
      await send('PUT', `/series/${series?.id}`, { cookie: editor.cookie, body: { name: 'Ведьмы Ланкра' } })
      expect(await find('ланкра')).toEqual(titles)
      expect(await find('плоский')).toEqual([])
      await send('DELETE', `/series/${series?.id}`, { cookie: editor.cookie })
      expect(await find('ланкра')).toEqual([])
      expect(await find('сестрички')).toEqual(['Вещие сестрички'])
   })

   test('does not mix the books of two series', async () => {
      for (const seriesNumber of [1, 2]) {
         for (const series of ['Алый цикл', 'Белый цикл']) {
            await addBook(editor.cookie, { ...input(`Том ${seriesNumber}`, 'Двухрядов'), series, seriesNumber })
         }
      }
      const cards: Card[] = await json(await send('GET', '/books?search=двухрядов', { cookie: reader.cookie }))
      const found = cards.map(({ series }) => series)
      expect([found[0], found[2]]).toEqual([found[1], found[3]] as never)
      expect(cards.map(({ seriesNumber }) => seriesNumber)).toEqual([1, 2, 1, 2])
   })
})

test('a book is saved while the worker writes', async () => {
   const path = `${process.env.DATA_DIR}/glava.db`
   const script = `
      const db = new (require('bun:sqlite').Database)(process.argv[1])
      db.run('begin immediate')
      db.run("insert into genres (id, name) values ('worker', 'Работник')")
      console.log('writes')
      await Bun.sleep(300)
      db.run('commit')`
   const worker = Bun.spawn([process.execPath, '-e', script, path], { stdout: 'pipe', stderr: 'inherit' })
   await worker.stdout.getReader().read()
   const body = { ...input('Не вовремя', 'Автор'), series: 'Занятая серия' }
   expect((await send('POST', '/books', { cookie: editor.cookie, body })).status).toBe(200)
   expect(await worker.exited).toBe(0)
})

test('a name in the form joins what is there already', async () => {
   await addBy('Первая', 'Пётр Иванов', ['Приключения'])
   const id = await addBy('Вторая', 'петр иванов', ['приключения'])
   const book: { more: Card[]; genres: { id: string }[] } = await json(
      await send('GET', `/books/${id}`, { cookie: reader.cookie }),
   )
   expect(book.more.map((card) => card.title)).toEqual(['Первая'])
   const cards: Card[] = await json(await send('GET', `/books?genre=${book.genres[0]?.id}`, { cookie: reader.cookie }))
   expect(cards.length).toBe(2)
})

test('the filter by author leaves out what the person only translated and joins the others', async () => {
   const own = await addBy('Доктор Живаго', 'Борис Пастернак', ['Роман'])
   const poems = await addBy('Сестра моя – жизнь', 'Борис Пастернак')
   const hamlet = {
      ...input('Гамлет', 'Уильям Шекспир'),
      authors: [
         { name: 'Уильям Шекспир', role: 'author' },
         { name: 'Борис Пастернак', role: 'translator' },
      ],
   }
   await addBook(editor.cookie, hamlet)

   const get = async (path: string) => json(await send('GET', path, { cookie: reader.cookie }))
   const authors: { id: string; name: string; books: number; written: number }[] = await get('/authors')
   const author = authors.find(({ name }) => name === 'Борис Пастернак')
   expect(author).toMatchObject({ books: 3, written: 2 })

   const cards: Card[] = await get(`/books?author=${author?.id}`)
   expect(cards.map(({ id }) => id).sort()).toEqual([own, poems].sort())
   const book: { more: Card[]; genres: { id: string }[] } = await get(`/books/${own}`)
   expect(book.more.map(({ id }) => id)).toEqual([poems])
   const both: Card[] = await get(`/books?author=${author?.id}&genre=${book.genres[0]?.id}`)
   expect(both.map(({ id }) => id)).toEqual([own])
   const found: Card[] = await get(`/books?search=пастернак&genre=${book.genres[0]?.id}`)
   expect(found.map(({ id }) => id)).toEqual([own])
})

test('the books of a series stand by their numbers, and the ones without a number last', async () => {
   const add = async (title: string, seriesNumber: number | null) =>
      addBook(editor.cookie, { ...input(title, 'Джордж Мартин'), series: 'Песнь Льда и Пламени', seriesNumber })
   const second = await add('Битва королей', 2)
   await add('Мир Льда и Пламени', null)
   const first = await add('Игра престолов', 1)
   await add('Межевой рыцарь', 0.5)

   const read = async (id: string): Promise<{ series: { id: string }; seriesNumber: number; inSeries: Card[]; more: Card[] }> =>
      json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
   const { series, inSeries, more } = await read(first)
   const titles = ['Межевой рыцарь', 'Игра престолов', 'Битва королей', 'Мир Льда и Пламени']
   expect(inSeries.map(({ title }) => title)).toEqual(titles)
   // They stand in the line of the series already.
   expect(more).toEqual([])

   const page: { name: string; books: Card[] } = await json(await send('GET', `/series/${series.id}`, { cookie: reader.cookie }))
   expect(page).toMatchObject({ name: 'Песнь Льда и Пламени', books: titles.map((title) => ({ title })) })
   expect((await send('GET', `/series/${series.id}`)).status).toBe(401)
   expect((await send('GET', '/series/none', { cookie: reader.cookie })).status).toBe(404)

   // An older form knows nothing of numbers and must not take them off.
   const old = { ...input('Битва королей', 'Джордж Мартин'), series: 'Песнь Льда и Пламени' }
   await send('PUT', `/books/${second}`, { cookie: editor.cookie, body: old })
   expect((await read(second)).seriesNumber).toBe(2)
})

describe('genres and series by themselves', () => {
   test.each(['genres', 'series'])('%s are made without a book, and one name only once', async (kind) => {
      const list = async (): Promise<{ id: string; name: string; books: number }[]> =>
         json(await send('GET', `/${kind}`, { cookie: editor.cookie }))
      const make = async (name: string) => send('POST', `/${kind}`, { cookie: editor.cookie, body: { name } })
      const { id }: { id: string } = await json(await make('  Тёмное фэнтези '))
      expect((await list()).find((row) => row.id === id)).toEqual({ id, name: 'Тёмное фэнтези', books: 0 })

      const again = await make('темное ФЭНТЕЗИ')
      expect(again.status).toBe(409)
      const reason: object = await json(again)
      expect(reason).toEqual({ code: 'nameTaken', values: { name: 'Тёмное фэнтези' } })
      expect((await make('   ')).status).toBe(400)

      // A book that names it takes the row that is there.
      const own = kind === 'genres' ? { genres: ['тёмное фэнтези'] } : { series: 'тёмное фэнтези' }
      await addBook(editor.cookie, { ...input(`Том для ${kind}`, 'Автор'), ...own })
      expect((await list()).filter(({ name }) => name === 'Тёмное фэнтези')).toEqual([{ id, name: 'Тёмное фэнтези', books: 1 }])
   })
})

describe('rights', () => {
   test('a reader changes no books and a guest sees none', async () => {
      const id = await addBy('Закрытая', 'Автор')
      const body = input('Моя', 'Я')
      expect((await send('POST', '/books', { cookie: reader.cookie, body })).status).toBe(403)
      expect((await send('PUT', `/books/${id}`, { cookie: reader.cookie, body })).status).toBe(403)
      expect((await send('DELETE', `/books/${id}`, { cookie: reader.cookie })).status).toBe(403)
      expect(await upload(reader.cookie, id, 'a.mp3', new Uint8Array(10))).toBe(403)
      for (const kind of ['genres', 'series']) {
         expect((await send('POST', `/${kind}`, { cookie: reader.cookie, body: { name: 'Моё' } })).status).toBe(403)
         expect((await send('POST', `/${kind}`, { body: { name: 'Моё' } })).status).toBe(401)
      }
      for (const path of ['/books', `/books/${id}`, '/genres', '/authors', '/my/books', '/files/any']) {
         expect((await send('GET', path)).status).toBe(401)
      }
   })
})

describe('files', () => {
   test('audio goes in parts, keeps the order of its names and answers ranges', async () => {
      const id = await addBy('Со звуком', 'Чтец')
      const bytes = await tone(4)
      expect(await upload(editor.cookie, id, 'Часть 10.mp3', bytes)).toBe(204)
      expect(await upload(editor.cookie, id, 'Часть 2.mp3', await tone(2))).toBe(204)
      expect(await upload(editor.cookie, id, 'virus.exe', bytes)).toBe(400)

      const book: { files: { id: string; name: string; durationMs: number }[] } = await json(
         await send('GET', `/books/${id}`, { cookie: reader.cookie }),
      )
      expect(book.files.map((file) => file.name)).toEqual(['Часть 2.mp3', 'Часть 10.mp3'])
      const file = book.files[1]
      expect(file?.durationMs).toBeWithin(3900, 4200)

      const url = `${process.env.APP_URL}/api/files/${file?.id}`
      expect((await fetch(url)).status).toBe(401)
      const headers = { cookie: reader.cookie, range: 'bytes=100-199' }
      const part = await fetch(url, { headers })
      expect(part.status).toBe(206)
      expect(part.headers.get('content-range')).toBe(`bytes 100-199/${bytes.length}`)
      expect(new Uint8Array(await part.arrayBuffer())).toEqual(bytes.slice(100, 200))
      expect((await fetch(url, { headers: { ...headers, range: 'bytes=99999999-' } })).status).toBe(416)
   })

   test('a recording that does not open is refused with a reason', async () => {
      const id = await addBy('С битым звуком', 'Чтец')
      expect(await upload(editor.cookie, id, 'broken.mp3', new Uint8Array(1000))).toBe(400)
      expect(await json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))).toMatchObject({ files: [] })
   })

   test('a playlist that calls itself a recording is not opened', async () => {
      const id = await addBy('С подвохом', 'Чтец')
      expect(await upload(editor.cookie, id, 'real.mp3', await tone(1))).toBe(204)
      const { files }: { files: { id: string }[] } = await json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const playlist = new TextEncoder().encode(`ffconcat version 1.0\nfile ${files[0]?.id}.mp3\n`)
      expect(await upload(editor.cookie, id, 'fake.mp3', playlist)).toBe(400)
   })

   test('the same recording sent twice stands in the book once, and nothing is left of the uploads', async () => {
      const id = await addBy('С повтором', 'Чтец')
      const bytes = await tone(1)
      expect(await upload(editor.cookie, id, 'a.mp3', bytes)).toBe(204)
      expect(await upload(editor.cookie, id, 'a.mp3', bytes)).toBe(204)
      expect(await json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))).toMatchObject({
         files: [{ name: 'a.mp3' }],
      })
      expect(readdirSync(storage.uploads)).toEqual([])
   })

   test('an upload nobody goes on with is swept away after a week', () => {
      const day = 24 * 60 * 60
      for (const [name, age] of [
         ['old', 8 * day],
         ['new', 6 * day],
      ] as const) {
         writeFileSync(storage.temporary(name), name)
         utimesSync(storage.temporary(name), Date.now() / 1000 - age, Date.now() / 1000 - age)
      }
      storage.sweepUploads()
      expect(readdirSync(storage.uploads)).toEqual(['new'])
      removeUpload(storage.temporary('new'))
   })

   test('nobody fills the memory of the server', async () => {
      const body = new Uint8Array(10 * 1024 * 1024 + 1)
      const headers = { cookie: reader.cookie, origin: process.env.APP_URL ?? '' }
      for (const path of ['images', 'auth/sign-in/social']) {
         expect((await fetch(`${process.env.APP_URL}/api/${path}`, { method: 'POST', headers, body })).status).toBe(413)
      }
   })

   test('a book keeps several texts, and an editor names them', async () => {
      const id = await addBy('С текстами', 'Писатель')
      await upload(editor.cookie, id, 'a.epub', epubOf(1800))
      await upload(editor.cookie, id, 'b.epub', epubOf(1800 * 2))
      // The browser sends a file once more when the answer is lost.
      await upload(editor.cookie, id, 'b.epub', epubOf(1800 * 2))
      const read = async (): Promise<{ files: { id: string; name: string; title: string | null; pages: number }[] }> =>
         json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const [first] = (await read()).files
      expect((await read()).files).toMatchObject([
         { name: 'a.epub', title: null, pages: 1 },
         { name: 'b.epub', title: null, pages: 2 },
      ])

      const path = `/files/${first?.id}`
      const rename = async (title: string, cookie?: string) => (await send('PUT', path, { cookie, body: { title } })).status
      expect(await rename('Чужое')).toBe(401)
      expect(await rename('Чужое', reader.cookie)).toBe(403)
      expect(await rename(' Перевод Рудницкого ', editor.cookie)).toBe(200)
      expect((await read()).files[0]?.title).toBe('Перевод Рудницкого')
      expect(await rename('', editor.cookie)).toBe(200)
      expect((await read()).files[0]?.title).toBeNull()
   })

   test('the choice of a text is remembered until it is taken back or the text is deleted', async () => {
      const id = await addBy('С выбором', 'Писатель')
      await upload(editor.cookie, id, 'a.epub', epubOf(1800))
      await upload(editor.cookie, id, 'b.epub', epubOf(1800 * 2))
      interface Read {
         pages: number
         files: { id: string }[]
         progress: { chosenTextId: string | null; lastTextId: string | null; status: string | null } | null
      }
      const read = async (cookie = reader.cookie): Promise<Read> => json(await send('GET', `/books/${id}`, { cookie }))
      const choose = async (textId: string | null, cookie?: string) =>
         (await send('PUT', `/my/books/${id}/chosen`, { cookie, body: { textId } })).status
      const [first, second] = (await read()).files.map((file) => file.id)

      expect(await choose(second ?? '')).toBe(401)
      expect(await choose(second ?? '', reader.cookie)).toBe(200)
      expect((await read()).progress).toMatchObject({ chosenTextId: second, lastTextId: null, status: null })
      expect((await read(editor.cookie)).progress).toBeNull()
      expect(await choose(null, reader.cookie)).toBe(200)
      expect((await read()).progress?.chosenTextId).toBeNull()

      // The number of pages is that of the text the person reads.
      expect((await read()).pages).toBe(1)
      const page = { textId: second, cfi: 'epubcfi(/6/2)', percent: 0.4 }
      await send('PUT', `/my/books/${id}/text`, { cookie: reader.cookie, body: page })
      expect(await read()).toMatchObject({ pages: 2, progress: { lastTextId: second, status: 'reading' } })
      expect((await read(editor.cookie)).pages).toBe(1)
      await choose(first ?? '', reader.cookie)
      expect((await read()).pages).toBe(1)

      // Who opens a text and listens turns no pages.
      const open = async (textId?: string, cookie?: string) =>
         (await send('PUT', `/my/books/${id}/opened`, { cookie, body: { textId } })).status
      expect(await open(first)).toBe(401)
      expect(await open('gone', reader.cookie)).toBe(404)
      expect(await open(first, reader.cookie)).toBe(200)
      expect((await read()).progress).toMatchObject({ lastTextId: first, texts: [{ fileId: second, percent: 0.4 }] })

      await choose(second ?? '', reader.cookie)
      await open(second, reader.cookie)
      expect((await send('DELETE', `/files/${second}`, { cookie: editor.cookie })).status).toBe(200)
      expect(await read()).toMatchObject({
         files: [{ id: first }],
         progress: { chosenTextId: null, lastTextId: null, texts: [], percent: 0.4 },
      })
   })

   test('the pages come from the EPUB and go with it, and nobody types them', async () => {
      const id = await addBy('Со страницами', 'Писатель')
      const read = async (): Promise<{ pages: number | null; files: { id: string }[] }> =>
         json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))

      await upload(editor.cookie, id, 'book.epub', epubOf(1801))
      const typed = { ...input('Со страницами', 'Писатель'), pages: 999 }
      expect((await send('PUT', `/books/${id}`, { cookie: editor.cookie, body: typed })).status).toBe(200)
      expect((await read()).pages).toBe(2)

      // A text that could not be counted leaves the number of the other one.
      expect(await upload(editor.cookie, id, 'a broken one.epub', new Uint8Array(100))).toBe(204)
      expect(await read()).toMatchObject({ pages: 2, files: [{ name: 'a broken one.epub' }, { name: 'book.epub' }] })

      await send('DELETE', `/files/${(await read()).files[1]?.id}`, { cookie: editor.cookie })
      expect((await read()).pages).toBeNull()
   })
})

describe('progress', () => {
   test('follows listening through all files to the end', async () => {
      const id = await addBy('Слушаю', 'Голос')
      await upload(editor.cookie, id, '1.mp3', await tone(2))
      await upload(editor.cookie, id, '2.mp3', await tone(2))
      const read = async (): Promise<{ files: { id: string }[]; progress: { status: string; percent: number } }> =>
         json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const [, second] = (await read()).files
      let n = 0
      const listen = async (ms: number) => {
         n += 1
         const place = { bookId: id, fileId: second?.id, ms, age: 0, isPlaying: true, speed: 1, sleep: null }
         const body = { ...place, n, keep: true, claims: true, continues: false }
         return send('PUT', '/my/player', { cookie: reader.cookie, body })
      }

      await listen(0)
      expect((await read()).progress).toMatchObject({ status: 'reading' })
      expect((await read()).progress.percent).toBeCloseTo(0.5, 1)
      await listen(2050)
      expect((await read()).progress.status).toBe('done')
      await listen(10)
      expect((await read()).progress.status).toBe('done')
      const positions: unknown[] = await json(await send('GET', `/my/books/${id}/positions`, { cookie: reader.cookie }))
      expect(positions.length).toBe(3)
   })

   test('a dropped book keeps its place and is read again only when the person goes on', async () => {
      const id = await addBy('Бросаю', 'Голос')
      await upload(editor.cookie, id, '1.mp3', await tone(2))
      await upload(editor.cookie, id, 'book.epub', epubOf(1800))
      interface Progress {
         status: string
         percent: number
         audioMs: number
      }
      const read = async (): Promise<{ files: { id: string; type: string }[]; progress: Progress }> =>
         json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))
      const sound = (await read()).files.find(({ type }) => type === 'audio')
      // The player remembers the numbers of the words from the test before.
      let n = 100
      const listen = async (ms: number, isPlaying: boolean) => {
         n += 1
         const place = { bookId: id, fileId: sound?.id, ms, age: 0, isPlaying, speed: 1, sleep: null }
         const body = { ...place, n, keep: false, claims: true, continues: false }
         return send('PUT', '/my/player', { cookie: reader.cookie, body })
      }
      const drop = async () => send('PUT', `/my/books/${id}/status`, { cookie: reader.cookie, body: { status: 'dropped' } })
      const turn = async (age: number) =>
         send('PUT', `/my/books/${id}/text`, { cookie: reader.cookie, body: { cfi: 'epubcfi(/6/2)', percent: 0.6, age } })

      await listen(1000, true)
      const { percent } = (await read()).progress
      expect(percent).toBeGreaterThan(0)
      await drop()
      expect((await read()).progress).toMatchObject({ status: 'dropped', percent, audioMs: 1000 })

      // The sound stops because of that, and its last word comes later.
      await listen(1100, false)
      expect((await read()).progress).toMatchObject({ status: 'dropped', audioMs: 1100 })
      await listen(1100, true)
      expect((await read()).progress.status).toBe('reading')

      // A page from before comes late, one turned after that is new.
      await drop()
      await turn(60_000)
      expect((await read()).progress.status).toBe('dropped')
      await turn(0)
      expect((await read()).progress).toMatchObject({ status: 'reading', percent: 0.6 })
   })

   test('nothing is kept about a book that is gone', async () => {
      const page = { cfi: 'epubcfi(/6/2)', percent: 0.5 }
      for (const [what, body] of [
         ['status', { status: 'done' }],
         ['rating', { value: 5 }],
         ['text', page],
      ] as const) {
         expect((await send('PUT', `/my/books/gone/${what}`, { cookie: reader.cookie, body })).status).toBe(404)
      }
   })

   test('a rating goes by halves from 0.5 to 5', async () => {
      const id = await addBy('С оценкой', 'Г')
      const rate = async (value: number | null) =>
         (await send('PUT', `/my/books/${id}/rating`, { cookie: reader.cookie, body: { value } })).status
      const read = async (): Promise<{ rating: number | null; ownRating: number | null }> =>
         json(await send('GET', `/books/${id}`, { cookie: reader.cookie }))

      for (const value of [0.5, 2.5, 5]) {
         expect(await rate(value)).toBe(200)
         expect(await read()).toMatchObject({ rating: value, ownRating: value })
      }
      for (const value of [0, 4.3, 5.5]) {
         expect(await rate(value)).toBe(400)
      }
      expect((await read()).ownRating).toBe(5)
      expect(await rate(null)).toBe(200)
      expect((await read()).ownRating).toBeNull()
   })

   test('the public page shows the books of a person and nothing private', async () => {
      const done = await addBy('Прочитана', 'А')
      const want = await addBy('Хочу', 'Б')
      const reading = await addBy('Читаю', 'В')
      const cookie = reader.cookie
      await send('PUT', `/my/books/${done}/status`, { cookie, body: { status: 'done' } })
      await send('PUT', `/my/books/${done}/rating`, { cookie, body: { value: 4.5 } })
      await send('PUT', `/my/books/${want}/status`, { cookie, body: { status: 'want' } })
      await send('PUT', `/my/books/${reading}/status`, { cookie, body: { status: 'reading' } })
      db.update(progress).set({ percent: 0.37 }).where(eq(progress.bookId, reading)).run()

      const text = await (await send('GET', `/people/${reader.id}`)).text()
      expect(text).toContain('Прочитана')
      expect(text).toContain('"ownRating":4.5')
      expect(text).toContain('Хочу')
      expect(text).toContain('Читаю')
      expect(text).not.toContain('percent')
      expect(text).not.toContain('0.37')
      expect(text).not.toContain('email')

      // Of a dropped book everybody sees how far the person came.
      await send('PUT', `/my/books/${reading}/status`, { cookie, body: { status: 'dropped' } })
      const { dropped }: { dropped: { id: string }[] } = await json(await send('GET', `/people/${reader.id}`))
      expect(dropped.find(({ id }) => id === reading)).toMatchObject({ status: 'dropped', percent: 0.37 })
   })
})
