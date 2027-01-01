import { beforeAll, expect, test } from 'bun:test'
import { addBook, register, send, written } from './client'

interface Part {
   books: { id: string; title: string }[]
   total: number
   next: number | null
}

const PART = 60
const COUNT = 130
const titles = Array.from({ length: COUNT }, (_, n) => `Частица ${n}`)

let editor: { cookie: string }
let reader: { cookie: string; id: string }
let ids: string[]
let author: string
let series: string

async function get<Answer = Part>(path: string, cookie = reader.cookie): Promise<Answer> {
   return (await (await send('GET', path, { cookie })).json()) as Answer
}

const query = (values: Record<string, string>) => new URLSearchParams(values).toString()

// walk goes through a list as a person does who scrolls to its end.
async function walk(path: string): Promise<{ sizes: number[]; ids: string[]; total: number }> {
   const parts: Part[] = []
   for (let from: number | null = 0; from !== null; from = parts.at(-1)?.next ?? null) {
      parts.push(await get(`${path}${path.includes('?') ? '&' : '?'}from=${from}`))
   }
   return {
      sizes: parts.map(({ books }) => books.length),
      ids: parts.flatMap(({ books }) => books.map(({ id }) => id)),
      total: parts[0]?.total ?? 0,
   }
}

beforeAll(async () => {
   editor = await register('parts editor', 'editor')
   reader = await register('parts reader', 'user')
   ids = []
   // Many of them come within one moment, as after an import.
   for (const [n, title] of titles.entries()) {
      const place = { series: 'Частицы', seriesNumber: n + 1 }
      ids.push(await addBook(editor.cookie, { title, ...place, authors: written('Плодовитый Автор') }))
   }
   const book = await get<{ authors: { id: string }[]; series: { id: string } }>(`/books/${ids[0]}`)
   author = book.authors[0]?.id ?? ''
   series = book.series.id
})

test('a long list comes in parts, with every book once and the number of all of them', async () => {
   const lists = [
      `/catalog?${query({ search: 'частица' })}`,
      `/catalog?${query({ author })}`,
      `/authors/${author}`,
      `/series/${series}`,
   ]
   for (const list of lists) {
      const { sizes, ids: walked, total } = await walk(list)
      expect([list, sizes, total]).toEqual([list, [PART, PART, COUNT - 2 * PART], COUNT])
      expect(walked.toSorted()).toEqual(ids.toSorted())
   }
   expect((await walk(`/series/${series}`)).ids).toEqual(ids)
   expect((await get(`/catalog?${query({ author })}`)).books).toHaveLength(PART)
})

test('the search looks through all the books, not only through the first part', async () => {
   const first = await get('/catalog')
   expect(first.books.some(({ id }) => id === ids[0])).toBe(false)
   expect(await get(`/catalog?${query({ search: 'частица 0' })}`)).toMatchObject({
      books: [{ id: ids[0] }],
      total: 1,
      next: null,
   })
   // An older version of the app asks for everything at once.
   expect(await get<unknown[]>(`/books?${query({ search: 'частица' })}`)).toHaveLength(COUNT)
})

test('the page of a book takes one line of the other books of the author', async () => {
   const id = await addBook(editor.cookie, { title: 'Вне цикла', authors: written('Плодовитый Автор') })
   const book = await get<{ more: { id: string }[] }>(`/books/${id}`)
   expect(book.more).toHaveLength(24)
   expect(book.more.some((other) => other.id === id)).toBe(false)
   expect((await get<{ more: { id: string }[] }>(`/books/${ids[0]}`)).more.map((other) => other.id)).toEqual([id])
   await send('DELETE', `/books/${id}`, { cookie: editor.cookie })
})

test('a strange place in the list is refused, and one past the end is empty', async () => {
   for (const from of ['-1', 'x', '1.5', '']) {
      expect([from, (await send('GET', `/catalog?from=${from}`, { cookie: reader.cookie })).status]).toEqual([from, 400])
   }
   expect(await get('/catalog?from=100000')).toMatchObject({ books: [], next: null })
})

test('the filter by files and its numbers agree', async () => {
   const holdings = await get<Record<string, number>>('/catalog/files', editor.cookie)
   for (const files of ['text', 'audio', 'none']) {
      expect([files, (await get(`/catalog?${query({ files })}`)).total]).toEqual([files, holdings[files] ?? -1])
   }
   expect(holdings.none).toBeGreaterThanOrEqual(COUNT)
   expect((await send('GET', '/catalog/files', { cookie: reader.cookie })).status).toBe(403)
   expect((await send('GET', '/catalog')).status).toBe(401)
})

test('the shelves come in parts, and the internet sees all of them', async () => {
   for (const [n, id] of ids.entries()) {
      const status = ['done', 'want', 'reading', 'dropped'][Number(n >= 70) + Number(n >= 75) + Number(n >= 127)]
      await send('PUT', `/my/books/${id}/status`, { cookie: reader.cookie, body: { status } })
   }
   expect(await get<unknown>('/my/shelves')).toEqual({ done: 70, want: 5, reading: 52, dropped: 3 })
   expect(await walk('/my/shelves/done')).toMatchObject({ sizes: [60, 10], total: 70 })
   expect((await walk('/my/shelves/reading')).ids.toSorted()).toEqual(ids.slice(75, 127).toSorted())
   expect((await walk('/my/shelves/dropped')).ids.toSorted()).toEqual(ids.slice(127).toSorted())
   expect((await send('GET', '/my/shelves/done')).status).toBe(401)
   expect((await send('GET', '/my/shelves/other', { cookie: reader.cookie })).status).toBe(400)

   const person = await get<Record<'reading' | 'want' | 'done' | 'dropped', unknown[]> & { totals: object }>(
      `/people/${reader.id}`,
      '',
   )
   const { reading, want, done, dropped } = person
   expect([reading, want, done, dropped].map(({ length }) => length)).toEqual([52, 5, PART, 3])
   expect(person.totals).toEqual({ reading: 52, want: 5, done: 70, dropped: 3 })
   const shelf = await walk(`/people/${reader.id}/shelves/done`)
   expect(shelf.ids.toSorted()).toEqual(ids.slice(0, 70).toSorted())
   expect((await walk(`/people/${reader.id}/shelves/reading`)).ids.toSorted()).toEqual(ids.slice(75, 127).toSorted())
   expect((await walk(`/people/${reader.id}/shelves/dropped`)).ids.toSorted()).toEqual(ids.slice(127).toSorted())
   expect((await send('GET', `/people/${reader.id}/shelves/other`)).status).toBe(400)
   const [card] = (await get(`/people/${reader.id}/shelves/reading`, '')).books
   expect(Object.keys(card ?? {}).toSorted()).toEqual([
      'authors',
      'century',
      'cover',
      'coverRatio',
      'id',
      'ownRating',
      'status',
      'title',
      'year',
   ])
})
